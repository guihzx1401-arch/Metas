# Sons

Todos os sons da V0.1 (motor, buzina, passos, portas, colisões, sirene, ambiente urbano e música)
são **sintetizados em tempo real** pelo `src/audio/AudioManager.js` (Web Audio), sem arquivos.

Para usar gravações próprias/licenciadas, coloque o arquivo aqui e registre em `AUDIO_FILES`
no `AudioManager.js`, por exemplo `horn: 'sounds/buzina.ogg'`. O arquivo passa a substituir o som
sintetizado com o mesmo nome. Use somente áudio original ou com licença compatível.
