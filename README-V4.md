# Race Intelligence 245 — V4.0
## Instalação sobre V3.2 já online
1. Extrai o ZIP. Em Code > Add file > Upload files, carrega os ficheiros dentro de RAIZ diretamente na raiz da branch main (não a pasta RAIZ). Confirma o commit.
2. Entra em scripts/ no GitHub. Carrega os ficheiros dentro de SCRIPTS nesse diretório e confirma o commit.
3. Entra em .github/workflows/ e substitui pages.yml e update.yml pelos ficheiros da pasta WORKFLOWS. Se o upload web dos workflows não estiver disponível, abre cada ficheiro existente, usa Edit e substitui o texto completo.
4. Actions > Atualizar dados Dakar > Run workflow > main. Aguarda visto verde. Depois Publicar GitHub Pages > Run workflow se necessário.
5. Abre o site e faz Ctrl+F5. Confirma V4.0 no rodapé, nova fotografia frontal, ligação Direto e painel de tempos intermédios.
Não alteres a pasta data, não apagues ficheiros existentes e não mudes as definições do GitHub Pages. A fotografia da capa tem um nome novo para evitar reutilização da anterior pelo cache. As imagens existentes permanecem na galeria. A atualização não exige chave de IA.
Publicações intermédias durante os três carregamentos podem falhar; o último deploy deve ser executado apenas após todos os commits.
## Acompanhamento de corrida e fonte oficial
O Race Center oficial oferece acompanhamento das passagens, posições, diferenças e cartografia. A organização oferece ainda aos concorrentes um Race Center personalizado:
https://competitors.dakar.com/en/communication/rc-2024
Contacto publicado: feathe@aso.fr.
O painel inclui um botão direto para a plataforma oficial. Na data de preparação do pacote, a página oficial ainda indicava a edição anterior; não foi possível verificar um feed público de parciais para 2027, nem confirmar uma API ou integração embutida. Não inventamos URLs de API, tempos, checkpoints, GPS ou classificações. Os parciais locais ficam vazios até haver dados reais.
O botão Atualizar consulta a última cópia publicada; o workflow já existente tenta recolher a cada 15 minutos. Os horários do GitHub Actions são aproximados, podem atrasar e a atualização do navegador a cada minuto não aumenta a frequência da fonte. Em caso de falha, o painel identifica dados antigos e encaminha para a fonte oficial.
## Configuração futura opcional (só após autorização)
Solicitar à ASO um URL personalizado público para o dorsal 245 e, se existir, um feed de cronometragem autorizado para redistribuição pública. O URL personalizado pode ser colocado em Settings > Secrets and variables > Actions > Variables > RI_RACE_CENTER_URL (HTTPS, domínio dakar.com ou worldrallyraidchampionship.com, sem query nem fragmento).
Se a ASO disponibilizar um feed cuja estrutura difere da descrita abaixo, é necessário implementar um adaptador para o converter. Não apontar a configuração para uma página HTML. Para um endpoint HTTPS autorizado que devolva este JSON, criar o repository secret RI_LIVE_FEED_URL. O URL não é publicado no snapshot nem nos logs. Só configurar quando se confirmar a autorização para publicar os próprios dados; GitHub Pages e o repositório são públicos. Nunca enviar telemetria privada ou dados do grupo de WhatsApp.
Formato RI Live Timing v1:
- schema: 1; event: "Dakar 2027"; bib: 245.
- stages: array de etapas; id: "P" ou "1" a "12"; observedAt: timestamp ISO 8601 com fuso horário; points: array dos pontos com passagem efetivamente registada.
- Para cada ponto: order (inteiro único 0–150); label (nome público do ponto), km (distância da especial, ou null), passedAt (timestamp ISO 8601 com fuso ou null), elapsedSeconds (inteiro em segundos ou null), rank (inteiro positivo ou null), gapSeconds (inteiro não negativo ou null), scope (âmbito da classificação, obrigatório quando rank/gap existem).
O fornecedor deve enviar o conjunto integral corrigido de pontos de cada etapa que inclua. Etapas não incluídas preservam o histórico. Se necessário anular dados, fornecer a etapa com points vazio e timestamp atualizado. O painel distingue resultados de etapa de parciais. O progresso indica apenas quilometragem do último ponto publicado.
Um feed não configurado, inválido ou com erro não cria tempos fictícios. Os resultados de testes são privados e não são incluídos nos dados de produção. A atualização do feed corre no mesmo workflow dos outros dados; não é streaming em tempo real.
