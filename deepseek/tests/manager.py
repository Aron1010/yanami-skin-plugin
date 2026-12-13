"""Exercise the GUI's command paths without presenting any dialogs."""
from pathlib import Path
import os
import sys
import tempfile
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import manager as app

def run(answers):
    dialogs=[]
    def answer(text,*buttons):
        dialogs.append(text)
        response=answers.pop(0)
        assert response in buttons,(text,response,buttons)
        return response
    with patch.object(app,'prompt',side_effect=answer):
        assert app.main()==0
    assert not answers
    return dialogs

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='yanami-manager-') as scratch:
        os.environ['DSH_HOME']=scratch
        profile=Path(scratch)/'profiles/desktop'
        profile.mkdir(parents=True)
        (profile/'package.json').write_text('{}')
        cfg=profile/'cordis.patch.yml'
        before='# personal\n[]\n'
        cfg.write_text(before)
        run(['安装','取消'])
        assert cfg.read_text()==before
        run(['安装','继续','完成'])
        assert 'yanami-blue-skin' in cfg.read_text()
        assert 'v4.3.0' in run(['检查安装','完成'])[0]
        run(['还原','取消'])
        assert 'yanami-blue-skin' in cfg.read_text()
        run(['还原','确认还原','完成'])
        assert cfg.read_text()==before
        print('PASS simulated choices with real isolated install, doctor, both cancels and restore')
