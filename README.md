# Screens WebOS

App de cartelería digital para televisores LG con WebOS.

## Requisitos

- Node.js 20+
- `@webosose/ares-cli` para packaging y deploy en TV real:
  ```bash
  npm install -g @webosose/ares-cli
  ```

## Desarrollo

```bash
npm install
npm run dev        # inicia en localhost:5173
```

La app corre en el browser para desarrollo. El proxy de Vite redirige
las llamadas a `/pairing/*` y `/device/*` hacia la API en producción.

## Build y deploy en TV

```bash
# 1. Build
npm run build

# 2. Empaquetar como .ipk
npm run package

# 3. Instalar en la TV (la TV debe estar en Developer Mode)
#    Primero registrá la TV con ares-setup-device
ares-setup-device --add tv --info "{ \"host\": \"<TV-IP>\", \"port\": 22, \"username\": \"prisoner\" }"

# 4. Instalar
npm run install-tv

# 5. Lanzar
npm run launch
```

## Activar Developer Mode en la TV

1. Settings → General → About This TV → TV Information
2. Presioná el número de compilación 5 veces hasta ver "Developer Mode"
3. Activá "Developer Mode" y reiniciá la TV
4. Instalá la app "LG Developer Mode" desde la LG Content Store para
   gestionar la IP y el certificado SSH

## Arquitectura

- **Pairing**: mismo flujo PIN que Android TV — el dashboard confirma
- **Sync**: descarga ZIPs via presigned URL, extrae con JSZip, guarda en IndexedDB
- **Player**: `<img>`/`<video>` HTML5, ciclo automático, fade entre slides
- **Heartbeat**: reporta estado cada 5 min al backend
- **Comandos**: polling cada 30s, soporta Reboot (reload app)
- **Reset pairing**: mantené OK + Atrás en el control por 3 segundos

## Diferencias vs Android TV

| Feature | Android TV | WebOS |
|---------|-----------|-------|
| Storage | Filesystem local | IndexedDB (ArrayBuffers) |
| Background sync | WorkManager | setInterval |
| Reboot | System API | `window.location.reload()` |
| Navigation | Activity stack | D-pad keydown |
