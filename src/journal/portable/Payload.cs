// SPDX-License-Identifier: GPL-3.0-or-later
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;

namespace Riftbound;

internal static class Payload
{
    private static Stream Resource(string name) =>
        typeof(Payload).Assembly.GetManifestResourceStream(name) ?? throw new InvalidDataException("缺少内置资源");

    private static void NoLinks(string path)
    {
        if (File.GetAttributes(path).HasFlag(FileAttributes.ReparsePoint))
            throw new IOException("便携版目录包含链接，请检查本地数据目录。");
    }

    private static void Ensure(string folder)
    {
        Directory.CreateDirectory(folder);
        NoLinks(folder);
    }

    private static string FileIn(string root, string name)
    {
        var parts = name.Split('/');
        if (parts.Any(p => p is "" or "." or ".." || p.IndexOfAny([':', '\\']) >= 0))
            throw new InvalidDataException("无效的资源路径");
        foreach (var part in parts[..^1])
        {
            root = Path.Combine(root, part);
            Ensure(root);
        }
        return Path.Combine(root, parts[^1]);
    }

    private static bool Matches(string file, string expected)
    {
        if (!File.Exists(file)) return false;
        NoLinks(file);
        using var content = File.OpenRead(file);
        return Convert.ToHexStringLower(SHA256.HashData(content)) == expected;
    }

    // Never unpack into a player's HunterPie folder. Only the embedded
    // immutable files are verified/repaired. Settings, account and DB are separate.
    internal static string Prepare(string dir)
    {
        Ensure(dir);
        var cache = Path.Combine(dir, "portable");
        Ensure(cache);
        using var manifest = Resource("files");
        var files = JsonSerializer.Deserialize<Dictionary<string,string>>(manifest)
                    ?? throw new InvalidDataException("文件清单无效");
        var root = Path.Combine(cache, "06-open");
        Ensure(root);
        using var archive = new ZipArchive(Resource("bundle"), ZipArchiveMode.Read);
        foreach (var (name, digest) in files)
        {
            string dest = FileIn(root, name);
            if (Matches(dest, digest)) continue;
            var entry = archive.GetEntry(name) ?? throw new InvalidDataException("文件缺失");
            var tmp = dest + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                entry.ExtractToFile(tmp);
                if (!Matches(tmp, digest)) throw new InvalidDataException("资源校验失败");
                File.Move(tmp, dest, overwrite: true);
            }
            finally { File.Delete(tmp); }
        }
        return root;
    }
}
