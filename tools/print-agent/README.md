# Impressão de etiquetas no PC da sala

Programa pequeno que corre no PC (Ubuntu) onde está ligada a máquina **Brother PT-E550W**. Pergunta ao site se há etiquetas na fila, imprime-as por USB e diz como correu.

```
telemóvel → site (fila) ← PC da sala → máquina por USB
```

Só faz pedidos para fora, por HTTPS: não é preciso abrir portas na rede. Se o PC estiver desligado, as etiquetas esperam na fila.

O código que fala com a máquina (`ptouch/`) e que desenha as etiquetas (`labels/`) vem do [INVENTARIUS](https://github.com/PortoSpaceTeamNI/INVENTARIUS).

## Instalar

Precisa de Docker e da máquina ligada por USB.

1. **Ver se o PC vê a máquina:**
   ```sh
   lsusb | grep -i brother
   ls -l /dev/usb/lp0        # se não existir: sudo modprobe usblp
   ```
2. **Descarregar o código** (`rebuild/v2` enquanto o site novo não estiver em produção; depois, `main`):
   ```sh
   git clone --depth 1 -b rebuild/v2 https://github.com/PortoSpaceTeamNI/porto-space-team-website.git
   cd porto-space-team-website/tools/print-agent
   ```
3. **Criar a chave** no painel do site, em Definições → Impressora de etiquetas, e colar as duas linhas num ficheiro `.env` nesta pasta:
   ```sh
   nano .env
   chmod 600 .env
   ```
4. **Arrancar:**
   ```sh
   docker compose up -d --build
   docker compose logs -f     # deve dizer "ligado ao site"
   ```

Volta a arrancar sozinho quando o PC reinicia, desde que o Docker arranque com o sistema (`sudo systemctl enable docker`).

## Primeira impressão

- [ ] Imprimir **uma** etiqueta de um sítio, em Inventário → Etiquetas → *Imprimir na sala*.
- [ ] Ler o QR com o leitor do inventário.
- [ ] Imprimir três de uma vez: saem numa tira, com meio corte entre elas.
- [ ] Se o texto sair ao contrário do que dá jeito para colar, pôr `PRINT_FLIP=true` no `.env` e repetir o `docker compose up -d`.

A máquina gasta cerca de 2,5 cm de fita no início de cada impressão: compensa mandar várias etiquetas juntas.

## Atualizar ou mudar de site

```sh
git pull && docker compose up -d --build
```

Para mudar do preview para produção, trocar `PST_URL` no `.env` e correr `docker compose up -d`. A chave mantém-se, porque a base de dados é a mesma.

## Problemas

| O que aparece | O que fazer |
|---|---|
| `o site recusou a chave` | Criar uma chave nova nas Definições e pô-la no `.env`. |
| `a máquina não está ligada ao PC por USB` | Ligar o cabo e a máquina; `sudo modprobe usblp`; `docker compose up -d --force-recreate`. |
| O Docker diz que `/dev/usb/lp0` não existe | O mesmo: a máquina tem de estar ligada quando o programa arranca. |
| `o PC não tem permissão` | Ver o grupo com `ls -l /dev/usb/lp0`. Se não for o `lp` (7), mudar `group_add` no `compose.yml`. |
| `a máquina não respondeu` | Desligar e ligar a máquina. Ver se há outro programa a usá-la: o INVENTARIUS antigo, o CUPS ou o P-touch Editor. |
| `device or resource busy` | O mesmo: só um programa de cada vez pode usar a máquina. |
| `sem fita`, `tampa aberta`, `fita errada` | Resolver na máquina e carregar em *Tentar de novo* no site. |

## Experimentar sem máquina

Com Go instalado, grava as etiquetas como imagens em vez de as imprimir:

```sh
PST_URL=https://… PST_PRINT_KEY=… PRINT_DIR=./etiquetas go run .
```

Os testes (`go test ./...`) correm no GitHub sempre que esta pasta muda.
