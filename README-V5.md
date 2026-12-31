# Race Intelligence 245 — V5.0 | Performance Analytics
## Atualizar V4.0
1. Extrair o ZIP. Carregar os ficheiros em RAIZ diretamente na raiz da branch main (Code > Add file > Upload files), sem criar uma pasta RAIZ.
2. Em scripts/, carregar o conteúdo de SCRIPTS.
3. Em .github/workflows/, substituir pages.yml e update.yml pelos de WORKFLOWS; se o upload web não for aceite, editar cada ficheiro existente e colar o conteúdo completo.
4. Actions > Atualizar dados Dakar > Run workflow > main. Após conclusão verde, executar Publicar GitHub Pages se ainda não estiver verde.
5. Abrir o endereço publicado, atualizar com Ctrl+F5 e confirmar V5.0 no rodapé. Na área Direto, selecionar Comparar parciais ou abrir #performance.
Manter data/snapshot.json, imagens, scripts anteriores e definições de publicação. Os workflows podem falhar durante transferências intermédias; concluir todos os passos antes de executar.
## Funcionalidade e método
- Seleção de etapa, especial e qualquer adversário da lista de concorrentes da Ultimate recebida do feed. As escolhas mantêm-se nas atualizações (ao mudar de etapa, a seleção volta a automática).
- Referência automática: rival com menor tempo acumulado no último ponto em que #245 tem tempo e pelo menos um adversário tem tempo. O dorsal fica fixo no cálculo de todas as linhas daquela visualização; não é uma classificação geral nem necessariamente o vencedor oficial da etapa.
- Tempos acumulados e posição acumulada do #245 (posição apenas quando fornecida pela fonte).
- Diferença acumulada = tempo #245 menos tempo do adversário no mesmo ponto.
- Tempo de segmento = tempo acumulado no ponto atual menos o anterior, dentro da mesma especial. Para o primeiro ponto listado, parte de zero, conforme o contrato de dados. A fonte necessita listar todos os pontos por ordem, incluindo os que ainda não têm passagens. Nunca atravessa um ponto em falta nem passa de uma especial a outra. Diferença no segmento = segmento #245 menos segmento adversário.
- Ranking por segmento: 1 + número de concorrentes com tempo de segmento estritamente menor. Empates partilham a posição. O denominador identifica o número de concorrentes com dados comparáveis, não a totalidade dos inscritos. Não é uma classificação oficial. Posições oficiais não são deduzidas.
- Exportar CSV compatível com Excel, com tempos em segundos, dados de origem e âmbito; impressão/guardar PDF pela caixa de impressão do navegador. Sem chave de IA.
- A página consulta a última cópia publicada a cada minuto, mantendo o workflow existente a cada 15 minutos. Não é streaming e horários do GitHub podem atrasar.
## Feed autorizado — ainda NÃO integrado com a API oficial
A ASO deve confirmar o acesso aos dados de todas as equipas Ultimate e autorização para redistribuição pública. O Race Center oficial continua acessível através da ligação existente. O endpoint ainda não foi identificado/validado para 2027, pelo que a plataforma não inventa tempos.
A configuração é a mesma da V4.0, secret RI_LIVE_FEED_URL. O servidor/adaptador autorizado deve devolver o JSON normalizado abaixo. Caso o fornecedor tenha outro formato, é necessário implementar um adaptador; não usar uma página HTML nem um endpoint não autorizado. A V4.0 (schema 1) continua reconhecida, mas só tem #245, pelo que não permite comparações.
Para cada etapa, enviar o conjunto integral corrigido de especiais e pontos; uma etapa omitida mantém histórico, uma etapa incluída substitui a versão anterior desde que a recolha não seja anterior. Se o fornecedor precisar anular registos, enviar os pontos atualizados. Nunca enviar conteúdo privado, telemetria privada ou mensagens de WhatsApp: GitHub Pages e commits do repositório são públicos.
### Formato RI Live Timing v2
Exemplo estrutural **fictício**, apenas para explicar o contrato; não copiar para produção:
schema=2, event="Dakar 2027", bib=245, category="Ultimate", stages=[...].
Por etapa: id ("P" ou "1" a "12"), observedAt (ISO 8601 com fuso, depois da data da etapa), specials (array completo).
Por especial: id (identificador único), order (inteiro único crescente), label (nome público), distanceKm (opcional), entrants (até 200, bib inteiro único, name opcional), points (até 150).
Por ponto: order (inteiro sequencial 1,2,3...; lista inclui pontos ainda sem tempos), label (público), km (opcional, da especial, não da etapa inteira), results (array, vazio se ainda não houver registos). Cada resultado: bib (tem de existir em entrants), elapsedSeconds (inteiro acumulado desde partida da especial ou null), rank (posição oficial Ultimate no ponto ou null), gapSeconds (diferença oficial para líder ou null), passedAt (timestamp público com fuso ou null). Pelo menos um tempo acumulado, posição ou passagem por resultado. Os tempos acumulados reiniciam em cada especial. Resultados, categorias e posições devem provir da fonte pública autorizada. Os nomes de concorrentes são opcionais; dorsal basta para seleção.
O limite de resposta é 5 MB; timestamps futuros e valores inválidos são rejeitados; em falha preservam-se os dados anteriores com aviso. Não se incluem credenciais no snapshot.
A área pública não contém dados de relatórios técnicos privados. O HTML de demonstração entregue separadamente usa tempos fictícios para validação visual e NUNCA deve ser carregado no GitHub.
