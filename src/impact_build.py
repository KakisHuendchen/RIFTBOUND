def attach(s,src,offline):
    a=s.index('function strike(){')
    b=s.index('\n',a)
    # Keep existing core line offsets for mini-src/generate.py.
    s=s[:a]+"""function strike(fixed=false){showContact(fixed===true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches){hit=performance.now()/1000;$('result').animate([{opacity:.68},{opacity:1}],{duration:320})}}"""+s[b:]
    s=s.replace('update();strike()', 'update();strike(true)')
    s=s.replace('function setup(restore=false){','function setup(restore=false){showContact.clear?.();')
    extra='\n'+(src/'impact-info.js').read_text()+(src/'impact.js').read_text()+(src/'impact-web.js').read_text()
    if offline:
        i=s.rindex('</script>')
        return s[:i]+extra+s[i:]
    return s+extra
