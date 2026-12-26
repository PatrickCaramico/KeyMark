# 🗝️ KeyMark - Cofre de links

<div align="center">
  <a href="https://keymark.netlify.app/" target="_blank">
    <img src="https://img.shields.io/badge/Acesse_o_Projeto_Online-000?style=for-the-badge&logo=netlify&logoColor=white" alt="Deploy Link">
  </a>
</div>

<br>

<p align="center">
  <a href="#sobre">Visão Geral</a> •
  <a href="#demo">Demonstração</a> •
  <a href="#funcionalidades">Funcionalidades</a> •
  <a href="#tech">Tecnologias</a> •
  <a href="#uso">Como Usar</a> •
  <a href="#instalacao">Instalação</a> •
  <a href="#status">Status</a>
</p>

---

<a id="sobre"></a>
## ✨ Visão Geral

**KeyMark** é um cofre de links e ideias minimalista focado em **produtividade** e **organização**. Ele permite que você capture URLs, notas e tarefas, categorize-os em filas, defina prioridades e acompanhe o tempo gasto em cada item usando um cronômetro integrado.

O objetivo é evitar a desorganização de abas abertas e centralizar seu fluxo de "Ler depois" ou "Implementar depois" em um único lugar.

---

<a id="demo"></a>
## 📸 Demonstração Visual

<div align="center">
  <table>
    <tr>
      <td align="center"><b>🌞 Tema Claro</b></td>
      <td align="center"><b>🌚 Tema Escuro</b></td>
    </tr>
    <tr>
      <td>
        <img src="assets/images/KeyMark_Claro.png" alt="KeyMark Tema Claro" width="400">
      </td>
      <td>
        <img src="assets/images/KeyMark_Escuro.png" alt="KeyMark Tema Escuro" width="400">
      </td>
    </tr>
  </table>
</div>

### 🎥 Em Ação

![Gif do Projeto](assets/images/Animacao_KeyMark.webp)

---

<a id="funcionalidades"></a>
## 🚀 Principais Funcionalidades

| Funcionalidade | Descrição |
| :--- | :--- |
| **Captura Multifuncional** | Salve URLs e notas curtas, com suporte para **Alias (Título Curto)** e **Estimativa de Tempo**. |
| **Priorização Visual** | Classifique seus itens com prioridade **Baixa**, **Média** ou **Alta**, refletidas visualmente nos cartões. |
| **Organização em Colunas** | Três categorias principais de fila: **📚 Ler Mais Tarde**, **📺 Assistir Mais Tarde** e **⚙️ Testar/Implementar**. |
| **Timer Integrado** | Rastreie o tempo real gasto em cada tarefa. Apenas um cronômetro pode rodar por vez para garantir foco total. |
| **Busca e Filtros** | Pesquise rapidamente por palavra-chave ou URL. Filtre a exibição por status (**Pendente** ou **Concluído**). |
| **Modo Claro/Escuro** | A alternância de tema é salva no navegador para seu conforto visual. |
| **Lixeira Inteligente** | Itens excluídos são armazenados temporariamente (os 10 mais recentes, com 5 visíveis) para restauração ou remoção permanente. |
| **Persistência e Backup** | Dados salvos automaticamente no Local Storage, com suporte para **Exportar** e **Importar** (formato JSON). A importação valida o arquivo e pede confirmação antes de substituir seus dados. |

---

<a id="tech"></a>
## 🛠️ Tecnologias Utilizadas

O KeyMark foi construído usando tecnologias web fundamentais, garantindo leveza e portabilidade, sem necessidade de backend.

<div style="display: inline_block"><br>
  <img align="center" alt="HTML5" height="40" width="50" src="https://raw.githubusercontent.com/devicons/devicon/master/icons/html5/html5-original.svg">
  <img align="center" alt="CSS3" height="40" width="50" src="https://raw.githubusercontent.com/devicons/devicon/master/icons/css3/css3-original.svg">
  <img align="center" alt="Js" height="40" width="50" src="https://raw.githubusercontent.com/devicons/devicon/master/icons/javascript/javascript-plain.svg">
  <img align="center" alt="Git" height="40" width="50" src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg">
</div>

## 📂 Estrutura do Projeto

```text
KeyMark/
├── index.html              # Estrutura da página
├── assets/
│   ├── CSS/style.css       # Layout e temas
│   ├── JS/core.js          # Regras: validação, URLs, tempo e backup
│   ├── JS/script.js        # Tela, armazenamento e timer
│   └── images/             # Imagens deste README
├── tests/core.test.js      # Testes das regras
├── LICENSE
└── README.md
```

<a id="uso"></a>
## 💡 Como Usar

1. No campo principal ("Link ou nota"), insira a URL ou texto da nota.

2. (Opcional) Preencha o título curto (só para links) e Estimativa de Tempo.

3. Clique no botão de Prioridade para alternar o nível de importância.

4. Escolha uma categoria (📚, 📺, ⚙️) para adicionar.

5. Focando com o Timer

Se o item tiver estimativa ou tempo registrado, o botão ⚙️ Controles Timer aparecerá.  

Clique em ▶️ Iniciar para iniciar. Outros timers serão pausados automaticamente.
 
6. Gerenciamento e Backup

**Editar:** Use o botão ✏️ Título nos links ou clique no texto das notas.

**Exportar/Importar:** Use os botões abaixo da busca para baixar um backup .json dos seus dados ou restaurá-los em outro dispositivo.

<a id="instalacao"></a>
## 💻 Instalação e Execução Local

Se você deseja rodar este projeto localmente, siga os passos abaixo:
```bash
git clone https://github.com/PatrickCaramico/KeyMark.git
cd KeyMark
```

Abra o arquivo `index.html` no navegador. Não há nada para instalar.

### Testes

Com Node 20 ou superior:

```bash
node --test
```

Conferência manual, antes de publicar:

1. Adicione um link, um endereço `www.` e uma nota. A nota não pode virar link.
2. Edite o título, conclua, filtre, busque, exclua e restaure um item.
3. Inicie o timer, recarregue a página e confira se o tempo continua de onde parou.
4. Exporte, importe o mesmo arquivo e confira a confirmação. Cancelar não pode mudar nada.
5. Repita o passo 2 só com o teclado. `Esc` fecha as janelas.

<a id="status"></a>
## 📌 Status

Projeto concluído, em manutenção: recebe correções, sem novas funcionalidades previstas.

Os dados ficam só no seu navegador. Exporte um backup antes de limpar os dados do site.

## 📄 Licença

Este projeto está licenciado sob a [Licença MIT](LICENSE).

---
<div align="center">
  <br>
  <p><b>Desenvolvido por <a href="https://github.com/PatrickCaramico">Patrick Caramico</a></b></p>
</div>

