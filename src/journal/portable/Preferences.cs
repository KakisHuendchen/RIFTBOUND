// SPDX-License-Identifier: GPL-3.0-or-later
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Riftbound;

internal static class Preferences
{
    public static void Prepare(string originalFolder, string privateFolder)
    {
        string source = Path.TrimEndingDirectorySeparator(Path.GetFullPath(originalFolder));
        string target = Path.TrimEndingDirectorySeparator(Path.GetFullPath(privateFolder));
        if (string.Equals(source, target, StringComparison.OrdinalIgnoreCase))
            throw new IOException("请将便携副本与原版 HunterPie 分开存放。");

        string settings = Path.Combine(target, "config.json");
        string accountDir = Path.Combine(target, "internal");
        string account = Path.Combine(accountDir, "account_config.json");
        try
        {
            foreach (string path in new[] { target, settings, accountDir, account })
                RejectLink(path);
            var config = Read(settings) ?? FirstRun(source);
            var privacy = Read(account) ?? new JsonObject();
            if (config["Version"]?.GetValue<int>() != 4)
                throw new JsonException();
            var client = Section(config, "Client");
            var wilds = Section(config, "Wilds");
            var meter = Section(Section(wilds, "Overlay"), "DamageMeterWidget");
            client["EnableAutoUpdate"] = false;
            meter["Initialize"] = true;
            privacy["IsBackupEnabled"] = false;
            privacy["IsHuntUploadEnabled"] = false;
            Directory.CreateDirectory(accountDir);
            Save(account, privacy);
            Save(settings, config);
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException or FormatException or ArgumentException)
        {
            throw new InvalidDataException("便携版 HunterPie 的配置格式无效。请先备份并检查副本的 config.json 和 internal/account_config.json。", ex);
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            throw new IOException("无法准备便携版 HunterPie 设置。请退出该副本，并检查副本目录的权限和空间。", ex);
        }
    }

    private static void RejectLink(string path)
    {
        try
        {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("配置路径为链接。");
        }
        catch (FileNotFoundException) { }
        catch (DirectoryNotFoundException) { }
    }

    private static JsonObject? Read(string path)
    {
        if (!File.Exists(path)) return null;
        using var file = File.OpenRead(path);
        if (file.Length > 8 * 1024 * 1024) throw new JsonException();
        return JsonNode.Parse(file, new JsonNodeOptions { PropertyNameCaseInsensitive = true },
            new JsonDocumentOptions { AllowDuplicateProperties = false }) as JsonObject ?? throw new JsonException();
    }

    private static void Save(string path, JsonObject data)
    {
        // Replace a complete document only. HunterPie writes UTF-8 without BOM.
        string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                JsonSerializer.Serialize(file, data, new JsonSerializerOptions { WriteIndented = true });
            File.Move(temp, path, overwrite: true);
        }
        finally { File.Delete(temp); }
    }

    private static JsonObject Section(JsonObject parent, string key)
    {
        parent[key] ??= new JsonObject();
        return parent[key] as JsonObject ?? throw new JsonException();
    }

    private static JsonObject FirstRun(string folder)
    {
        // The upstream V5Config serializes Version = 4. Never copy the source
        // object wholesale: it can contain secrets, paths and type metadata.
        const string defaults = """
            {"Version":4,"Client":{"Language":"zh-cn.xml","DefaultGameType":"Wilds",
              "LastConfiguredGame":"MonsterHunterWilds","MinimizeToSystemTray":false},
             "Wilds":{"RichPresence":{"EnableRichPresence":false},"Overlay":{
              "DamageMeterWidget":{"Enabled":true,"ShowOnlySelf":false,"ShouldShowDPS":true}}}}
            """;
        var config = JsonNode.Parse(defaults)!.AsObject();
        // A standalone copy may sit beside another application's config.json.
        if (!File.Exists(Path.Combine(folder, "HunterPie.exe"))) return config;
        try
        {
            string path = Path.Combine(folder, "config.json");
            RejectLink(path);
            var original = Read(path);
            if (original?["Version"]?.GetValue<int>() != 4) return config;
            if (original["Client"]?["Language"] is JsonValue language && language.TryGetValue<string>(out var name)
                && name is "de-de.xml" or "en-us.xml" or "es-es.xml" or "es-mx.xml" or "fr-fr.xml" or "it-it.xml"
                    or "ja-jp.xml" or "ko-kr.xml" or "pt-br.xml" or "ru-ru.xml" or "zh-cn.xml" or "zh-tw.xml")
                config["Client"]!["Language"] = name;
            if (original["Overlay"] is JsonObject general)
                CopyFlags(general, Section(config, "Overlay"), "IsEnabled HideWhenUnfocus");
            if (original["Wilds"]?["Overlay"] is not JsonObject overlay) return config;
            var destination = config["Wilds"]!["Overlay"]!.AsObject();
            foreach (string key in new[] { "DamageMeterWidget", "BossesWidget", "ClockWidget", "ActivitiesWidget",
                         "PrimarySpecializedToolWidget", "SecondarySpecializedToolWidget" })
                if (overlay[key] is JsonObject widget) ImportWidget(key, widget, Section(destination, key));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException
                                    or InvalidOperationException or FormatException or ArgumentException)
        {
            // A missing, locked or incompatible optional source must not block startup.
            return JsonNode.Parse(defaults)!.AsObject();
        }
        return config;
    }

    private static void CopyFlags(JsonObject from, JsonObject to, string keys)
    {
        foreach (string key in keys.Split(' '))
            if (from[key] is JsonValue v && v.TryGetValue<bool>(out bool value)) to[key] = value;
    }

    private static void ImportWidget(string key, JsonObject from, JsonObject to)
    {
        void Number(string field, double min, double max)
        {
            if (from[field] is JsonValue v && v.TryGetValue<double>(out double n) && n >= min && n <= max)
                to[field] = n;
        }
        void Choice(string field, params string[] choices)
        {
            if (from[field] is not JsonValue v) return;
            if (v.TryGetValue<int>(out int index) && index >= 0 && index < choices.Length) to[field] = index;
            else if (v.TryGetValue<string>(out string? name) && choices.Contains(name)) to[field] = name;
        }
        CopyFlags(from, to, "Initialize Enabled HideWhenUiOpen IsCompactModeEnabled");
        Number("Opacity", 0, 1);
        Number("Scale", 0.1, 2);
        if (from["Position"] is JsonObject p && p["X"] is JsonValue x && p["Y"] is JsonValue y
            && x.TryGetValue<double>(out var left) && y.TryGetValue<double>(out var top)
            && Math.Abs(left) <= 65536 && Math.Abs(top) <= 65536)
            to["Position"] = new JsonObject { ["X"] = left, ["Y"] = top };
        switch (key)
        {
            case "DamageMeterWidget":
                CopyFlags(from, to, "ShouldHighlightMyself ShouldBlurNames ShouldShowOtomos ShowOnlySelf ShouldShowDPS ShouldShowDamage IsStatusEnabled IsAffinityEnabled IsRawDamageEnabled IsElementalDamageEnabled ShouldShowPlots IsPlotSlidingWindowEnabled IsOldPlotDiscardingEnabled");
                Choice("DpsCalculationStrategy", "RelativeToQuest", "RelativeToJoin", "RelativeToFirstHit");
                Choice("DamagePlotStrategy", "TotalDamage", "DamagePerSecond", "MovingAverageDamagePerSecond");
                Number("PlotSamplingInSeconds", 1, 60);
                Number("PlotSlidingWindowInSeconds", 5, 120);
                Number("PlotLineSmoothing", 0, 1);
                Number("PlotLineThickness", 0.2, 3);
                foreach (string field in new[] { "PlayerSelf", "PlayerFirst", "PlayerSecond", "PlayerThird", "PlayerFourth", "NpcColor" })
                    if (from[field] is JsonObject color && color["Value"] is JsonValue value
                        && value.TryGetValue<string>(out var hex) && Regex.IsMatch(hex, @"^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?\z"))
                        to[field] = new JsonObject { ["Value"] = hex };
                break;
            case "BossesWidget":
                CopyFlags(from, to, "DynamicResize IsTypeEnabled IsHealthBarEnabled IsHealthTextEnabled IsStaminaBarEnabled IsStaminaTextEnabled IsWeaknessEnabled IsTargetingEnabled ShowOnlyTarget EnableParts HideUnknownParts AutoHideParts EnableAilments AutomaticallyHideAilments");
                Choice("TargetMode", "LockOn", "MapPin", "AutoQuest", "Infer");
                Choice("Orientation", "Horizontal", "Vertical");
                Choice("PartsAilmentsOrientation", "Horizontal", "Vertical");
                Number("PartColumns", 1, 5);
                Number("CompactModeColumnLimit", 1, 10);
                break;
            case "ClockWidget": CopyFlags(from, to, "IsMoonPhaseEnabled Use24HourFormat"); break;
            case "ActivitiesWidget": CopyFlags(from, to, "IsMaterialRetrievalEnabled IsIngredientsCenterEnabled"); break;
            default: CopyFlags(from, to, "IsShowOnlyInHuntingZoneEnabled"); break;
        }
    }
}
