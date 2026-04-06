# parchis-5p

Monorepo TypeScript para un Parchís multijugador en LAN con:

- app móvil Expo React Native
- servidor local WebSocket
- motor de juego autoritativo
- protocolo compartido cliente-servidor

## Estructura

- `apps/mobile-app`: cliente Expo para crear/unirse a salas y jugar
- `apps/local-server`: servidor WebSocket en memoria para partidas LAN
- `packages/game-engine`: reglas, tablero, turnos y validación de movimientos
- `packages/shared-protocol`: tipos estrictos para mensajes cliente/servidor

## Requisitos

- Node.js reciente
- `pnpm`

## Instalación

```bash
pnpm install
```

## Scripts del monorepo

```bash
pnpm build
pnpm test
pnpm lint
```

## Ejecutar el servidor LAN

Desarrollo:

```bash
pnpm --filter @parchis-5p/local-server dev
```

Ejecución normal:

```bash
pnpm --filter @parchis-5p/local-server build
pnpm --filter @parchis-5p/local-server start
```

Variables opcionales:

- `HOST`: por defecto `0.0.0.0`
- `PORT`: por defecto `8080`

Ejemplo:

```bash
HOST=0.0.0.0 PORT=8080 pnpm --filter @parchis-5p/local-server start
```

## Ejecutar la app móvil

```bash
pnpm --filter @parchis-5p/mobile-app dev
```

Después:

1. Abre Expo en emulador o dispositivo físico.
2. Introduce la IP local de la máquina donde corre el servidor.
3. Usa el puerto del servidor, normalmente `8080`.

## Flujo básico de uso

1. Inicia el servidor local.
2. Inicia la app Expo.
3. En la app, indica `IP + puerto`.
4. Crea una sala o únete con un código de sala.
5. Marca tu jugador como listo.
6. El host inicia la partida.
7. Durante la partida, el cliente solo envía comandos y el servidor valida todo.

## Pantallas de la app

- `Home`: entrada principal
- `Join/Create room`: conexión al servidor y acceso a sala
- `Lobby`: jugadores, ready state y arranque de partida
- `Game board`: tablero simple con estado autoritativo del servidor
- `End screen`: resultado final

## Arquitectura

### Servidor

- WebSocket con `ws`
- gestión de salas en memoria
- una `GameState` autoritativa por sala
- validación de comandos antes de mutar estado
- difusión de estado actualizado a todos los clientes de la sala

### Cliente móvil

- Expo + React Native + TypeScript
- Zustand para estado local de UI y red
- conexión WebSocket directa al servidor LAN
- renderizado del tablero a partir del `GameState` recibido

### Motor de juego

- sin UI
- sin red
- sin dependencias externas de runtime
- estado completamente serializable a JSON
- reglas de tablero, turnos y movimientos separadas por módulos

## Qué soporta ahora

- crear sala
- unirse a sala
- marcar ready
- iniciar partida
- tirar dado
- mover ficha legal
- actualización de estado en tiempo real
- cierre de sala y manejo básico de desconexiones

## Limitaciones actuales

- no hay base de datos
- no hay autenticación
- el estado vive solo en memoria
- la reconexión es amigable a nivel cliente, pero no restaura una sesión exacta del servidor
- el tablero móvil es funcional, no final

## Desarrollo por paquete

Motor de juego:

```bash
pnpm --filter @parchis-5p/game-engine build
pnpm --filter @parchis-5p/game-engine test
```

Protocolo compartido:

```bash
pnpm --filter @parchis-5p/shared-protocol build
```

Servidor:

```bash
pnpm --filter @parchis-5p/local-server test
```

## Notas

- El servidor es la fuente de verdad del estado de la partida.
- El cliente no decide movimientos válidos; solo solicita acciones.
- Si vas a probar en red local con un teléfono físico, asegúrate de que móvil y servidor estén en la misma LAN.
