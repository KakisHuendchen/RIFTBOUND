"""Keep status independent of the five direct elemental damage channels."""
from pathlib import Path
import json

def status_code():
    src = Path(__file__).parent
    code = (src/'status.js').read_text()
    for field in ('weapons','monsters','moves','zones'):
        value = (src/('status_'+field+'.json')).read_text().strip()
        token = '__'+field.upper()+'__'
        assert code.count(token)==1 and json.loads(value)
        code = code.replace(token,value)
    return code
