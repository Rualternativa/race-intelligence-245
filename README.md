# Race Intelligence 245 — Dakar 2027

Painel de acompanhamento independente de Pedro Gonçalves e Nuno Sousa (SVR, Toyota Hilux T1+, dorsal 245). Interface portuguesa, sem dependências frontend, sem dados fictícios ou chaves de API.

## Publicar gratuitamente no GitHub Pages

1. Crie um repositório GitHub (por exemplo `race-intelligence-245`) na sua conta, ramo principal `main`. Para GitHub Pages gratuito use em regra um repositório público.
2. Descomprima o ZIP. Copie **o conteúdo** da pasta `race-intelligence-245` para a raiz do repositório, incluindo a pasta oculta `.github`. Pode usar GitHub Desktop ou os comandos abaixo.
3. No repositório vá a **Settings → Pages → Build and deployment → Source → GitHub Actions**.
4. Em **Settings → Actions → General**, confirme que Actions e as ações oficiais GitHub são permitidas. Os workflows pedem as permissões necessárias; se uma política da organização bloquear a escrita, ajuste-a ou use um repositório próprio.
5. Na aba **Actions**, execute manualmente `Atualizar dados Dakar` (Run workflow). Depois de terminar, o workflow `Publicar GitHub Pages` é iniciado automaticamente. Também pode executar este último manualmente.
6. Quando o deploy estiver concluído, o endereço será apresentado em **Settings → Pages**. Normalmente terá o formato `https://UTILIZADOR.github.io/race-intelligence-245/`.

### Comandos opcionais
Dentro da pasta descomprimida, depois de criar o repositório vazio:
```bash
git init -b main
git add .
git commit -m "Race Intelligence 245"
git remote add origin https://github.com/UTILIZADOR/race-intelligence-245.git
git push -u origin main
```
Substitua UTILIZADOR pelo nome real. O GitHub pode pedir autenticação. Não coloque tokens no repositório.

## Domínio próprio

**Opção A — GitHub Pages:** Em Settings → Pages defina o domínio personalizado (ex. `dakar.portalternativa.pt`, apenas uma sugestão). No fornecedor DNS crie um CNAME do subdomínio para `UTILIZADOR.github.io`, sem caminho. Siga as verificações apresentadas no GitHub, valide o domínio e ative HTTPS. Não altere o domínio principal nem os registos de email. Se quiser manter o ficheiro CNAME no projeto, escreva apenas o subdomínio nele.

**Opção B — servidor / alojamento próprio:** publique `index.html`, `styles.css`, `app.js` e `data/snapshot.json` no diretório público do subdomínio. Mantenha `scripts/` e `requirements.txt` fora do diretório público, mas com a estrutura original do projeto para o atualizador. No servidor, instale Python 3.10+ e lxml (`pip install -r requirements.txt` ou um ambiente virtual). Utilize uma tarefa cron (a cada 15 minutos) que execute `python /caminho/projeto/scripts/update.py` e publique atomicamente o snapshot na pasta pública. Por exemplo:
```bash
*/15 * * * * /caminho/venv/bin/python /caminho/projeto/scripts/update.py && cp /caminho/projeto/data/snapshot.json /caminho/publico/data/snapshot.tmp && mv /caminho/publico/data/snapshot.tmp /caminho/publico/data/snapshot.json
```
Crie a pasta de destino antes; substitua os caminhos. Em alojamento sem Python/cron, prefira a opção A.

## Teste local
```bash
python -m pip install -r requirements.txt
python scripts/update.py
python -m http.server 8000
```
Abra http://localhost:8000. Não abra index.html diretamente via file://: o browser pode bloquear a leitura de JSON.

## Dados e atualização

- Calendário: https://www.dakar.com/en/overall-route — extração da tabela oficial.
- Classificações: https://www.dakar.com/en/rankings e páginas oficiais por etapa /en/stage-N/car (incluindo /en/stage-0/car). A página oficial ainda não apresenta resultados ao preparar esta versão. O adaptador procura tabelas HTML com cabeçalhos explícitos e apenas o dorsal 245; não inventa resultados, não presume que a classificação automóvel seja Ultimate. O formato efetivo de janeiro deve ser verificado assim que os resultados sejam publicados. Se existir apenas renderização dinâmica, PDF ou API privada, é necessária uma integração adicional autorizada; nesse caso os links oficiais continuam disponíveis. O Race Center não é consultado por endpoints não documentados.
- Notícias: RSS de pesquisa pública Google Notícias (Pedro Gonçalves + Dakar, desde dezembro 2026). Mostra título, fonte, data e ligação; não copia artigos. Também são recolhidos títulos e links de https://www.dakar.com/en/news. Uma referência editorial do Autosport é apresentada separadamente. Podem surgir notícias gerais ou omissões do indexador.
- A atualização automática tenta ocorrer cada 15 minutos durante a prova, conforme disponibilidade do GitHub Actions (agendamentos podem atrasar, ser suspendidos por inatividade ou sofrer limites). O frontend recarrega o JSON local a cada 60 segundos. O botão Atualizar consulta a última versão publicada, não dispara nova recolha nos servidores.
- Falhas preservam dados anteriormente verificados; o painel informa a hora da recolha e o estado das fontes. O arquivo inicial foi recolhido em 30/12/2026.
- Os resultados recolhidos são observações e podem ser provisórios, revistos ou incompletos. O boletim é gerado localmente por regras, não por um modelo de IA; não faz análise de performance sem dados validados.
- Depois de 1 de fevereiro, deixa de consultar as páginas de etapa; desative o workflow agendado após a prova para evitar atividade desnecessária.

## Acesso e privacidade
O link GitHub Pages é público por padrão; um endereço não divulgado não é autenticação. Se pretender limitar aos membros do grupo WhatsApp, use autenticação real no servidor (por exemplo acesso protegido no alojamento) ou serviço com controlo de acesso. Não guarde dados privados, mensagens, contactos, fotografias não autorizadas ou telemetria privada nesta versão. A aplicação não envia mensagens automáticas e não presta assistência à condução/navegação em competição. Confirme com a organização a autorização de reutilização/integração da informação antes de divulgar amplamente. Existe também um Race Center personalizado disponibilizado pela ASO aos concorrentes: https://competitors.dakar.com/fr/communication/rc-2024.

## Testes
```bash
python -m unittest discover -s scripts -p 'test_*.py'
```
Os testes incluem uma tabela sintética expressamente identificada como teste, com casos positivos e negativos. Não demonstram a compatibilidade futura com o site real.

## Versão 2.0 — atualização de um repositório existente
Mantenha os workflows atuais e o ficheiro `data/snapshot.json` já publicado. Carregue e substitua na raiz os 3 ficheiros `index.html`, `styles.css`, `app.js` do pacote de atualização. Dentro da pasta `scripts`, substitua `update.py` e, opcionalmente, `test_update.py`. Pode fazer um único commit usando GitHub Desktop ou dois via navegador. Depois execute manualmente **Atualizar dados Dakar** uma vez, aguarde o workflow de publicação e atualize o browser. Não crie outro repositório. O frontend funciona também com o snapshot V1; a previsão e comparação aparecem após a atualização do motor.

O mapa é um esquema interativo de cidades, sem traçado ou GPS; a ligação ao mapa oficial permite visualizar o percurso publicado. A comparação utiliza dorsais 245, 240, 254, 232 e compara posições na mesma etapa/âmbito. O cenário real de tabelas oficiais ainda não pode ser verificado. A previsão Open-Meteo (uso não comercial, conforme termos em https://open-meteo.com/en/terms) é representativa do centro da cidade de chegada, não da especial. Cache de uma hora; até 16 dias, sujeita a alteração. Sem recolha de dados privados. Sem fotografias não autorizadas. A análise resume posições por regras, não atribui causas. A ficha técnica está baseada no perfil oficial https://www.dakar.com/en/competitor/245.
