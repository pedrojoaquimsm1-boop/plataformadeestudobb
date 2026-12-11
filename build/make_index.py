# Gera index.html (site estático) a partir de app/pj-study-flow.html
import pathlib
r=pathlib.Path(__file__).resolve().parent.parent
app=(r/'app'/'pj-study-flow.html').read_text(encoding='utf8')
head='''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="auth.css">
<script>window.PJ_GATED=true</script>
<script src="env.js"></script>
<style>*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}</style>
</head>
<body class="gated">
<div id="auth-root" hidden></div>
'''
(r/'index.html').write_text(head+app+'\n<script type="module" src="auth.js"></script>\n</body>\n</html>\n',encoding='utf8')
print('index.html gerado')
