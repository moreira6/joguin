# Animal World — Vite

Jogo educativo de plataforma para praticar nomes de animais em inglês. Projeto feito com Vite + JavaScript puro, sem framework de jogo e sem imagens externas obrigatórias.

## Rodar no computador

1. Instale o **Node.js LTS**: https://nodejs.org/
2. Extraia a pasta `animal-world-vite`.
3. Abra a pasta no VS Code.
4. Abra o terminal dentro da pasta e execute:

```bash
npm install
npm run dev
```

5. Abra o endereço local mostrado pelo Vite (normalmente `http://localhost:5173`).

## Publicar no Vercel

1. Envie todos os arquivos desta pasta para um repositório no GitHub.
2. No Vercel, escolha **Add New → Project** e importe o repositório.
3. O Vercel detecta Vite automaticamente. Confira:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Clique em **Deploy**.

Não altere os nomes das pastas `src` e dos arquivos de configuração.

## Controles

- Andar: `←` / `→` ou `A` / `D`
- Pular: `Espaço`, `W` ou `↑`
- Pausar: botão PAUSAR ou `Esc`
- Celular/tablet: botões na tela

## Como funciona

- 20 fases em quatro mundos: floresta, fazenda, oceano e safári.
- Colete as letras da palavra na ordem correta.
- Letras distratoras aparecem progressivamente nas fases mais avançadas.
- Pegue moedas, evite os inimigos, encontre a chave e alcance a porta de saída.
- O jogo salva o avanço durante a sessão atual. Atualizar a página reinicia a aventura.
