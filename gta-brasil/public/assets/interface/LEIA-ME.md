# Interface

Os ícones e marcadores da interface (seta de objetivo, anel, ícones do HUD, botões do controle
móvel) são desenhados por código em `src/ui/UITextures.js` na inicialização, em vez de PNGs.
Arquivos colocados aqui podem substituí-los carregando-os no `PreloadScene` com a mesma chave.
