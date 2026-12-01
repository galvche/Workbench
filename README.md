# Antigravity Workspace Launcher
<img width="2548" height="1532" alt="image" src="https://github.com/user-attachments/assets/aedb8ecf-b073-4f4a-9706-18c520ba2445" />

Antigravity Workspace Launcher es una extension para Visual Studio Code que permite guardar, organizar y abrir rapidamente diferentes espacios de trabajo desde una interfaz visual.

Incluye:

- Barra lateral con favoritos y rutas guardadas.
- Lanzador visual para abrir carpetas.
- Apertura de rutas en la ventana actual o en una ventana nueva.
- Apertura de varias carpetas en el Explorer de VS Code.
- Integracion en el menu contextual del Explorer.
- Tema oscuro "Google Antigravity Dark".
- Configuracion de apertura automatica al iniciar VS Code.

## Requisitos

- Visual Studio Code 1.85 o posterior.
- Windows, macOS o Linux para usar el codigo fuente.
- PowerShell para el metodo de instalacion local automatica en Windows.

## Instalar desde GitHub

### 1. Descargar el repositorio

Descarga el codigo mediante el boton **Code > Download ZIP** en GitHub o ejecuta:

```powershell
git clone https://github.com/galvche/Workbench.git
cd Workbench
```

### 2. Instalar en Windows con PowerShell

Desde la carpeta descargada, ejecuta:

```powershell
.\scripts\install-local.ps1
```

El script copia la extension a:

```text
%USERPROFILE%\vscode\extensions\local.antigravity-workspace-launcher-0.1.0
```

Despues, en VS Code:

1. Pulsa `Ctrl+Shift+P`.
2. Ejecuta `Developer: Reload Window`.
3. Abre la barra lateral y busca **Antigravity Launcher**.

Nota: si PowerShell bloquea el script por la politica de ejecucion, puedes habilitarlo solo para la sesion actual:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\install-local.ps1
```

## Instalar manualmente

1. Copia la carpeta del proyecto al directorio de extensiones de VS Code.
2. Usa esta ruta en Windows:

```text
%USERPROFILE%\.vscode\extensions\local.antigravity-workspace-launcher-0.1.0
```

3. Reinicia VS Code o ejecuta `Developer: Reload Window`.

La extension descomprimida debe contener `package.json`, `src/`, `media/` y `themes/`.

## Usar la extension

- Usa el comando `Antigravity Launcher: Abrir Workspace Launcher` desde la paleta de comandos (`Ctrl+Shift+P`).
- Guarda la carpeta actual desde `Antigravity Launcher: Guardar carpeta actual en favoritos`.
- Pulsa una ruta guardada para abrirla.
- Haz clic con el boton derecho sobre una carpeta del Explorer para agregarla a los favoritos.
- Ejecuta `Antigravity Launcher: Aplicar tema visual (Google Antigravity Dark)` para seleccionar el tema incluido.

## Configuracion

Abre la configuracion de VS Code y busca **Antigravity Workspace Launcher**.

### Abrir al iniciar

La opcion `Antigravity Launcher: Open On Startup` admite:

- `always`: abre el lanzador siempre al iniciar.
- `empty`: abre el lanzador solo si no hay una carpeta o workspace abierto.
- `never`: no abre el lanzador automaticamente.

### Abrir en ventana nueva

La opcion `Antigravity Launcher: Open In New Window By Default` determina si las rutas se abren en una ventana nueva de forma predeterminada.

## Desarrollo y pruebas

Instala las dependencias solo si las necesitas; las pruebas actuales usan el ejecutor integrado de Node.js.

```powershell
npm test
```

Para probar la extension en un Extension Host de VS Code:

1. Abre la carpeta del proyecto en VS Code.
2. Pulsa `F5`.
3. VS Code abrira una ventana de desarrollo con la extension activa.

## Configuracion compartida

El repositorio incluye `.vscode/settings.json` con la configuracion visual y de editor usada por el proyecto:

- Tema `Google Antigravity Dark`.
- Iconos Material.
- Fuente, cursor, minimapa y scroll configurados.
- Formateo al guardar y ajuste de linea.
- Configuracion de inicio y aprobacion automatica de comandos de Git.

Estas opciones se cargan automaticamente al abrir la carpeta del proyecto. Para aplicarlas a todos tus proyectos, abre `Preferencias: Abrir configuracion de usuario (JSON)` desde `Ctrl+Shift+P` y copia alli las propiedades que quieras.

El tema instalado por esta extension proporciona `Google Antigravity Dark`. El tema de iconos `Material Icon Theme` es una extension externa y puede requerir que la instales desde el Marketplace.

## Probar una compilacion VSIX

Para generar un archivo `.vsix` y distribuirlo mediante VS Code:

```powershell
npm install --global @vscode/vsce
vsce package
code --install-extension antigravity-workspace-launcher-0.1.0.vsix
```

## Desinstalar

Elimina esta carpeta:

```text
%USERPROFILE%\.vscode\extensions\local.antigravity-workspace-launcher-0.1.0
```

Luego ejecuta `Developer: Reload Window`.
