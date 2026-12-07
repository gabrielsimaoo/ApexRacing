# 🏎️ APEX GT — Grand Touring Championship

**APEX GT** (`apex-gt-racing`) é um jogo de corrida 3D da categoria Grand Touring (GT3) desenvolvido para navegadores web com **Three.js** e **Vite**[cite: 2, 4]. O projeto oferece uma experiência completa de competição em pista, incluindo garagem de veículos, seleção de circuitos, assistências de pilotagem, telemetria em tempo real e inteligência artificial configurável[cite: 2].

---

## ✨ Funcionalidades Principais

* **Garagem & Setup de Corrida:**
  * Seleção de veículos da categoria **GT3 World Series** com visualização de especificações técnicas[cite: 2].
  * Escolha de circuitos com pré-visualização do traçado em canvas dedicado (`#track-preview-canvas`) e metadados da pista[cite: 2].
  * Configuração de corridas com **3, 5 ou 8 voltas**[cite: 2].
  * Grid com oponentes controlados por IA (**6, 8 ou 12 carros** no total) e três níveis de dificuldade: **Amador**, **GT Pro** e **Endurance**[cite: 2].
  * Alternância de período do dia (**Dia** ou **Noite**)[cite: 2].
* **Mecânicas de Pilotagem & Assistências:**
  * Controle de Tração (**TCS**), Freios Antibloqueio (**ABS**) e transmissão **Automática ou Manual**[cite: 2].
  * Sistema de **Vácuo (Drafting)** ativo com indicador visual no HUD[cite: 2].
  * Luzes de largada estilo F1/GT3 e sistema de reposicionamento rápido na pista[cite: 2].
* **HUD & Telemetria em Tempo Real:**
  * Tacômetro digital com arco de RPM, LEDs de troca de marcha (*shift lights*), marcha engatada e velocímetro (KM/H)[cite: 2].
  * Barras de telemetria dos pedais de freio e acelerador, além de indicadores de status das assistências[cite: 2].
  * Cronometragem completa com tempo da volta atual, melhor volta, recorde da pista e divisão por setores (**S1, S2, S3**)[cite: 2].
  * Minimapa dinâmico, tabela de classificação (*leaderboard*) ao vivo, múltiplas câmeras (incluindo câmera de perseguição GT) e retrovisor/olhar para trás[cite: 2].

---

## 🎮 Controles

| Tecla | Ação |
| :--- | :--- |
| **W / ↑** | Acelerar |
| **S / ↓** | Frear / Ré |
| **A / D** ou **← / →** | Direção (Esquerda / Direita) |
| **Q / E** | Reduzir / Subir marcha (Câmbio Manual) |
| **V / X** | Olhar para trás |
| **C** | Alternar câmera |
| **R** | Reposicionar carro na pista |
| **M** | Silenciar / Ativar áudio |
| **ESC** | Pausar / Continuar corrida |[cite: 2]

---

## 🛠️ Tecnologias Utilizadas

* **[Three.js](https://threejs.org/):** Motor de renderização 3D WebGL[cite: 4].
* **[Vite](https://vitejs.dev/):** Ferramenta de build e servidor de desenvolvimento, configurado para empacotar a aplicação no formato **IIFE** (`apex-gt.iife.js`) e folha de estilos única (`apex-gt.css`)[cite: 4, 7].
* **HTML5 & CSS3:** Interface sobreposta (Menu, HUD, Modais de Pausa e Resultados) utilizando as fontes *Orbitron* e *Rajdhani*[cite: 2].

---

## 📁 Estrutura do Projeto

```text
apex-gt-racing/
├── dist/                  # Arquivos compilados para produção (apex-gt.iife.js e apex-gt.css)
├── src/                   # Código-fonte da aplicação (ponto de entrada: src/main.js)
├── index.html             # Estrutura principal da interface, HUD e canvas do jogo
├── start.bat              # Script de inicialização rápida no Windows (abre o index.html no Chrome/navegador padrão)
├── vite.config.js         # Configuração de build IIFE e saída de assets do Vite
├── package.json           # Dependências e scripts NPM
└── .gitattributes         # Configuração de normalização de quebra de linha (LF)
```[cite: 1, 2, 3, 4, 7]

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
* **Node.js** (versão 20.19+ ou 22.12+ recomendada pelo Vite 8)[cite: 5]
* **npm**

### 1. Instalação das dependências
```bash
npm install
