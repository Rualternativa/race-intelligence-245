# Race Intelligence 245 · Dakar 2027 — V3.1
Plataforma independente de acompanhamento público da dupla Pedro Gonçalves / Nuno Sousa (SVR, dorsal 245). Não é uma aplicação oficial da ASO ou da equipa.

## Publicação no repositório existente
O pacote de atualização preserva o ficheiro `data/snapshot.json` que o teu workflow está a manter. Não apagues o repositório, não substituas a pasta `data` e não alteres o endereço GitHub Pages.
1. Em **Code > Add file > Upload files**, carrega os ficheiros da pasta RAIZ na raiz do repositório. Confirma o commit na branch main.
2. Entra em `scripts/`, escolhe **Add file > Upload files** e carrega os dois ficheiros da pasta SCRIPTS. Confirma o commit.
3. Entra em `.github/workflows/`, escolhe **Add file > Upload files** e carrega os dois ficheiros da pasta WORKFLOWS, com os nomes originais. Confirma o commit.
4. Em **Actions > Atualizar dados Dakar > Run workflow > main > Run workflow**, aguarda o visto verde. Em seguida **Publicar GitHub Pages > Run workflow** se o último deploy ainda não estiver verde.
5. Abre https://rualternativa.github.io/race-intelligence-245/ e usa Ctrl+F5. Deverás visualizar V3.1 no rodapé, relatório de corrida, previsão meteorológica, mapa, calendário, media e botão Instalar aplicação.
6. Verifica o modo etapa do mapa, a seleção do relatório, o TXT e CSV (vazios de resultados antes da prova), e o estado das fontes. O botão de instalação deve abrir o diálogo de instruções ou o prompt nativo, consoante o dispositivo.

Se o formulário web do GitHub rejeitar um ficheiro da pasta WORKFLOWS, abre o ficheiro correspondente no GitHub, clica no lápis Edit, substitui apenas o texto pelo conteúdo do ficheiro fornecido e grava com Commit changes. Mantém Settings > Pages > Source: GitHub Actions. Não é necessário criar outro workflow.
As publicações intermédias durante os carregamentos podem falhar: aguarda os três commits e executa o workflow manualmente no fim.

## Atualização visual V3.1
Versão completa que substitui o pacote V3.0. Inclui as três imagens WebP fornecidas, sem alterações aos originais: capa fotográfica, destaque da máquina, galeria com ampliação e navegação de teclado, metadados para partilha de link e cache local das fotografias. Confirma com a equipa que tens autorização para publicação pública das imagens; não foi confirmada a autoria, data ou localização das mesmas.
Se já publicaste a V3.0, é suficiente substituir `index.html`, `styles.css`, `intel.js`, `sw.js`, `README.md` e carregar as três imagens `hilux-*.webp` na raiz; depois substituir `pages.yml` em `.github/workflows`. Os restantes ficheiros não foram alterados. Em caso de dúvida usa o pacote completo.

## Funcionalidades
- Atualização automática do calendário, classificações reconhecidas e notícias oficiais/RSS.
- Classificações e comparação de pilotos portugueses apenas entre registos da mesma etapa e âmbito. Não se estimam posições; o formato dos resultados oficiais terá de ser confirmado quando a corrida começar.
- Relatório automático por etapa, evolução, diferença para o líder, TXT, CSV, boletim para copiar/partilhar via WhatsApp. Não envia mensagens automaticamente.
- Mapa Leaflet/OpenStreetMap com pontos de cidades, ligações indicativas, seleção de etapas e fallback esquemático. Não é o traçado da especial nem telemetria. O Race Center oficial é o acesso a posições/tempos públicos em direto; sem API GPS autorizada confirmada.
- Previsão Open-Meteo para as próximas cinco etapas quando a cidade de chegada e a data estiverem disponíveis; cache de uma hora e aviso de antiguidade. Não serve para decisões de condução, segurança ou logística.
- Centro multimédia: links oficiais de vídeo, fotografia (podem ter condições próprias) e publicações oficiais recentes. Não são copiadas fotografias/vídeos.
- PWA instalável via Chrome/Edge ou Safari (Adicionar ao ecrã principal). HTML e dados em cache para leitura offline depois de uma consulta com a aplicação instalada/serviço de cache ativo. Mapas, notícias externas, Race Center e atualizações precisam de ligação. Nenhum tile OpenStreetMap é armazenado offline pelo serviço.
- Versões nos endereços de CSS/JS para evitar partilha de ficheiros antigos em cache.

## IA opcional (não necessária)
O relatório base é automático por regras, sem chamadas pagas e sem chave. Uma edição editorial por IA pode ser ativada através da OpenAI Responses API. O modelo seleciona índices de frases já calculadas; o site apenas mostra as frases exatas selecionadas, nunca texto livre inventado pelo modelo. Só é feita uma tentativa por dia UTC, quando existem resultados e os factos mudaram. Se os factos forem corrigidos no mesmo dia, o digest anterior é ocultado; o relatório factual permanece atualizado. Uma falha do modelo também não interrompe a recolha.

Para ativar voluntariamente:
- Em Settings > Secrets and variables > Actions > Secrets, adiciona o secret de repositório `OPENAI_API_KEY` com uma chave própria. Nunca coloques a chave num ficheiro, num commit, na página ou no WhatsApp.
- Em Variables, adiciona `RI_AI_ENABLED` com o valor `true`. Opcionalmente `RI_AI_MODEL` (por defeito: `gpt-4.1-mini`).
- Executa Atualizar dados Dakar. A API tem faturação própria; o plano ChatGPT não inclui necessariamente créditos API. Não é necessária para o projeto. Para desativar, remove a variável ou muda o valor para false.
Só são enviados para a API pequenos factos desportivos públicos sobre o dorsal 245. Não são enviados dados de WhatsApp, credenciais privadas da equipa, GPS reservado ou telemetria.

## Fontes
- https://www.dakar.com/en/overall-route
- https://www.dakar.com/en/rankings
- https://www.dakar.live.worldrallyraidchampionship.com/en/
- https://www.dakar.com/en/spectator-zones
- https://www.dakar.com/en/home-gallery
- https://www.photosdakar.com/en/
- https://www.dakar.com/en/mobile-application
- https://open-meteo.com/
- https://www.openstreetmap.org/copyright
- https://competitors.dakar.com/en/communication/rc-2024 — a organização anuncia a possibilidade de Race Centers personalizados para concorrentes; a equipa pode pedir informação e autorização antes de qualquer integração mais profunda.

## Testes
Executa `python -m unittest discover -s scripts -v` (requer Python e lxml) e `node --check app.js && node --check intel.js && node --check sw.js`.
Na preparação da V3.1 passaram 11 testes Python, verificação de IDs HTML, YAML/JSON, sintaxe de JavaScript e testes de lógica de frontend com dados pré-prova e resultados sintéticos em memória. Os resultados de teste não estão no snapshot publicado. O navegador local neste ambiente não tinha o executável Chromium disponível; a aparência final, o mapa real, o fluxo PWA offline e a instalação devem ser confirmados no site publicado. Também foram validados os ficheiros gráficos WebP e referências de imagens/galeria da V3.1; a avaliação visual final depende de publicação. O modelo opcional foi testado com uma resposta simulada, não com uma chave real. As classificações do Dakar 2027 ainda não podem ser comprovadas antes da publicação dos resultados.

## Restauro se necessário
No GitHub, usa o histórico para recuperar a versão anterior dos ficheiros editados (index.html, app.js, styles.css, scripts e workflows). Não elimines os dados, nem o repositório. Executa novamente Publicar GitHub Pages após o restauro. Se já tiveres instalado a PWA, limpa os dados do site/instalação antiga antes de usar uma versão anterior; a V3 usa cache versionada. 

## V4.0
Ver README-V4.md para instalação incremental, centro de acompanhamento das passagens intermédias e ligação futura de um feed autorizado. O novo painel funciona como ponto de acesso ao Race Center oficial enquanto não houver feed validado.

## V5.0
Ver README-V5.md: comparação de tempos Ultimate por especial, adversário selecionável, análise de segmentos e exportação, com compatibilidade do feed anterior.
