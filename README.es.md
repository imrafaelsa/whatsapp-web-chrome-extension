<p align="center">
  <a href="README.md">English</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <b>Español</b>
</p>

# WhatsApp Web.js Manager: Carpetas y Recursos extras

Extensión de Chrome que agrega **carpetas de grupos**, **botones extra** y un **modo privado** dentro del propio WhatsApp Web, en la página que ya usas.

Es un fork de [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension). Conserva el panel lateral original y le suma todo lo que ves abajo.

![Carpetas dentro de WhatsApp Web](docs/images/usage-open-folder.png)

> **Nota:** la interfaz de la extensión está en portugués de Brasil, y así aparece en las capturas. Hay un pequeño glosario en [Palabras de la interfaz](#palabras-de-la-interfaz).

## Contenido

1. [Qué hace](#qué-hace)
2. [Instalación](#instalación)
3. [Cómo usar](#cómo-usar)
   - [Carpetas de grupos](#carpetas-de-grupos)
   - [Botones en la parte superior del chat](#botones-en-la-parte-superior-del-chat)
   - [Botones en cada mensaje](#botones-en-cada-mensaje)
   - [Ventana de Recursos extras](#ventana-de-recursos-extras)
   - [Modo privado](#modo-privado)
   - [Panel lateral](#panel-lateral)
4. [Actualizar](#actualizar)
5. [Privacidad y seguridad](#privacidad-y-seguridad)
6. [Solución de problemas](#solución-de-problemas)
7. [Para desarrolladores](#para-desarrolladores)
8. [Créditos y licencia](#créditos-y-licencia)

## Qué hace

| Área | Funciones |
| --- | --- |
| 📁 **Carpetas de grupos** | Crea carpetas con nombre y emoji, mete grupos en ellas, abre una carpeta para ver solo sus grupos y mira cuántos mensajes sin leer tiene cada una. |
| ➕ **Botones extra** | 👍 me gusta, 🌐 traducir, 📝 transcribir audios, 📌 fijar, ✉️ marcar como leído/no leído, ⚡ respuestas rápidas, ⏰ tarea con recordatorio, 👤 guardar contacto, ℹ️ datos del chat, 💬 chatear con cualquier número, ⬇️ descargar estados. |
| 🕶️ **Modo privado** | Difuminar nombres, fotos, vistas previas, mensajes y el cuadro de texto; ocultar "escribiendo" y "grabando"; sin palomitas azules; modo invisible; ver estados y escuchar audios sin avisar; desactivar llamadas; recuperar mensajes eliminados. |

Cada función se puede activar o desactivar por separado.

## Instalación

Necesitas **Google Chrome** (u otro navegador Chromium, como Edge o Brave). La extensión se instala en modo desarrollador porque no está en la Chrome Web Store.

### 1. Descarga el código

En la página del repositorio, haz clic en **Code ①** y luego en **Download ZIP ②**. Descomprime el archivo en un lugar donde lo vayas a dejar, por ejemplo `Documentos`.

![Code → Download ZIP](docs/images/install-download-zip.png)

Si usas git: `git clone https://github.com/imrafaelsa/whatsapp-web-chrome-extension.git`

### 2. Cárgala en Chrome

1. Escribe `chrome://extensions` en la barra de direcciones y pulsa Enter.
2. Activa el **Modo Desarrollador ①** (arriba a la derecha).
3. Haz clic en **Cargar descomprimida ②** y elige la carpeta descomprimida: la que contiene `manifest.json`.
4. Aparece la tarjeta **WhatsApp Web.js Manager** **③**. El botón **↻** sirve para actualizar (ver [Actualizar](#actualizar)).

![chrome://extensions con la extensión cargada](docs/images/install-extensions-es.png)

> El ZIP suele descomprimirse en una carpeta como `whatsapp-web-chrome-extension-main`. Elige esa carpeta, no la carpeta superior.

### 3. Abre WhatsApp Web

Entra en [web.whatsapp.com](https://web.whatsapp.com) e inicia sesión como siempre. La barra de carpetas aparece encima de la lista de chats. Si WhatsApp Web ya estaba abierto, recarga la pestaña una vez (F5).

Consejo: haz clic en el icono de rompecabezas de la barra de Chrome y fija la extensión. Su icono abre el [panel lateral](#panel-lateral).

## Cómo usar

### Carpetas de grupos

La barra de carpetas está justo debajo de los filtros de WhatsApp (Todos, No leídos, Favoritos…).

![Barra de carpetas](docs/images/usage-folder-bar.png)

1. **Tus carpetas.** Cada una muestra el emoji, el nombre y cuántos mensajes sin leer tiene. Haz clic para abrirla, clic derecho para editarla o eliminarla, y usa el **+** del final para crear una nueva.
2. **Recursos extras**: abre la ventana de ajustes ([detalles](#ventana-de-recursos-extras)).
3. **Nuevo chat por número**: abre un chat con cualquier número sin guardar el contacto. Sin código de país, usa +55 (Brasil).

**Crear una carpeta:** haz clic en **+**, escribe el nombre y elige un emoji. También puedes pegar cualquier emoji o usar `Win + .` en Windows.

![Nueva carpeta](docs/images/usage-new-folder.png)

Al guardar, se abre la lista de tus grupos. Busca (las tildes no importan), marca los grupos y haz clic en **Salvar** (Guardar). "Só grupos sem pasta" muestra solo los grupos que todavía no están en ninguna carpeta. Un grupo puede estar en más de una carpeta; el emoji de la derecha indica en cuáles ya está.

![Elegir los grupos](docs/images/usage-pick-groups.png)

**Abrir una carpeta:** haz clic en ella **①**. La lista de chats se reemplaza por los grupos de esa carpeta **②**, con hora y mensajes sin leer. Haz clic en un grupo para abrir el chat. La flecha **←**, o un nuevo clic en la carpeta, vuelve a todos los chats. La **×** (al pasar el ratón) quita el grupo de la carpeta, y el lápiz edita el nombre y el emoji.

![Carpeta abierta](docs/images/usage-open-folder.png)

### Botones en la parte superior del chat

![Botones en la parte superior del chat](docs/images/usage-chat-header.png)

1. **📌 Fijar**, **✉️ marcar como leído/no leído**, **⚡ respuestas rápidas** (el texto entra en el cuadro de mensaje para que lo revises), **⏰ tarea** (Chrome avisa a la hora elegida; al hacer clic en el aviso se abre el chat) y **ℹ️ datos del chat** (número, ID, enlace wa.me, participantes). En chats con alguien que no está en tus contactos aparece también **👤 guardar contacto**.
2. **Botón de carpeta**: marca las carpetas donde debe estar este grupo, o crea una carpeta nueva que ya lo incluya.

### Botones en cada mensaje

Pasa el ratón por encima de un mensaje y los botones aparecen a su lado.

![Botones en los mensajes](docs/images/usage-message-tools.png)

1. **👍 Me gusta** y **🌐 traducir**. En los audios aparece **📝 transcribir** en lugar de traducir.
2. **Transcripción** del audio, dentro de la burbuja. Necesita una clave de Gemini o de OpenAI ([ver abajo](#ventana-de-recursos-extras)).
3. **Traducción**, dentro de la burbuja. Usa el traductor integrado de Chrome: funciona en tu ordenador y no necesita clave. La primera vez de cada idioma, Chrome descarga el paquete del idioma.

### Ventana de Recursos extras

Ábrela con el botón de ajustes al principio de la barra de carpetas. Tiene seis pestañas:

| Pestaña | Para qué sirve |
| --- | --- |
| **Botões** (Botones) | Interruptor general y una casilla para cada botón. |
| **Privacidade** (Privacidad) | Modo privado: interruptor general y cada opción. |
| **Respostas** (Respuestas) | Añadir o eliminar respuestas rápidas. |
| **Tarefas** (Tareas) | Tus tareas: marcar como hecha o eliminar. |
| **IA** | Idioma de la traducción y la clave de Gemini u OpenAI para transcribir. |
| **Apagadas** (Eliminados) | Mensajes eliminados que se recuperaron. |

![Pestaña Botones](docs/images/usage-settings-buttons.png)

**Clave para transcribir:** crea una clave en [Google AI Studio](https://aistudio.google.com/apikey) (Gemini) o en [OpenAI](https://platform.openai.com/api-keys) y pégala en la pestaña **IA**. El audio se envía a ese servicio, y el cobro, si lo hay, va a tu cuenta. Las claves se guardan solo en tu navegador.

### Modo privado

Activa el **Modo privado** en la pestaña **Privacidade** y marca lo que quieras.

![Pestaña Privacidad](docs/images/usage-settings-privacy.png)

| Opción | Qué hace |
| --- | --- |
| Difuminar nombres, fotos, mensajes recientes, chat, cuadro de texto | Lo oculta a quien mire tu pantalla. Pasa el ratón para verlo. |
| Ocultar "escribiendo..." / "grabando audio..." ⚠ | La otra persona no ve que estás escribiendo o grabando. |
| Ver estados sin aparecer ⚠ | No apareces en la lista de quienes vieron el estado. |
| Escuchar audios sin avisar ⚠ | Quien lo envió no ve que lo escuchaste. |
| Desactivar confirmación de lectura ⚠ | Sin palomitas azules para los demás. El "leído" pasa a "leído solo para ti", igual que cuando desactivas la confirmación de lectura en WhatsApp. |
| Ocultar "en línea" ⚠ | Modo invisible: no apareces en línea. |
| Desactivar llamadas en WhatsApp Web | Oculta los botones de llamada y bloquea las llamadas desde la web. |
| Recuperar mensajes eliminados | Muestra el texto original de los mensajes eliminados para todos, dentro de la burbuja y en la pestaña **Apagadas**. Solo funciona con mensajes que llegaron con WhatsApp Web abierto. |

> ⚠ **Las opciones marcadas con ⚠ cambian lo que WhatsApp Web envía a los servidores de WhatsApp.** WhatsApp no permite clientes modificados, así que existe riesgo de restricción de tu cuenta. Úsalas bajo tu propio riesgo. Todas las opciones del modo privado empiezan desactivadas.

### Panel lateral

Haz clic en el icono de la extensión en la barra de Chrome para abrir el panel lateral. La pestaña **Pastas** muestra las mismas carpetas: lo que cambias en un lugar aparece en el otro al instante. Ahí también puedes arrastrar las carpetas para cambiar el orden y hacer una copia de seguridad con **Export/Import** en la pestaña **Settings**.

<p align="center"><img src="docs/images/usage-side-panel.png" alt="Panel lateral" width="360"></p>

### Palabras de la interfaz

| Portugués | Español |
| --- | --- |
| Pastas / Nova pasta | Carpetas / Nueva carpeta |
| Recursos extras | Recursos extra |
| Botões / Privacidade / Respostas / Tarefas / Apagadas | Botones / Privacidad / Respuestas / Tareas / Eliminados |
| Modo privado | Modo privado |
| Salvar / Cancelar / Excluir | Guardar / Cancelar / Eliminar |
| Só grupos sem pasta | Solo grupos sin carpeta |

## Actualizar

1. Descarga el ZIP nuevo y reemplaza la carpeta antigua (o ejecuta `git pull` en la carpeta).
2. En `chrome://extensions`, haz clic en **↻** en la tarjeta de la extensión.
3. Recarga la pestaña de WhatsApp Web (F5).

Tus carpetas y ajustes se conservan.

## Privacidad y seguridad

- Carpetas, ajustes, tareas y respuestas rápidas se guardan solo en tu navegador (`chrome.storage.local`). No se envía nada al autor de la extensión.
- La traducción funciona en tu ordenador, con el traductor integrado de Chrome.
- Solo dos funciones usan servicios externos, y solo si pones una clave: la transcripción de audios y, cuando Chrome no traduce un idioma, la traducción por IA. Van a Google (Gemini) o a OpenAI, con tu clave.
- Este proyecto no está afiliado a WhatsApp ni a Meta. Úsalo de acuerdo con los Términos de Servicio de WhatsApp.

## Solución de problemas

| Problema | Solución |
| --- | --- |
| Error que dice que falta el archivo de manifiesto al cargar | Elegiste la carpeta equivocada. Elige la que contiene `manifest.json`. |
| La barra de carpetas no aparece | Recarga la pestaña de WhatsApp Web. Comprueba que la extensión está activada y en la versión 1.4.0 o posterior. Tienes que haber iniciado sesión. |
| Aparece un botón redondo de carpeta abajo a la izquierda | WhatsApp cambió su diseño y la barra no se pudo colocar sobre la lista de chats. El botón abre las mismas carpetas en un panel flotante. |
| Los botones no aparecen en la parte superior del chat | Abre un chat. Revisa la pestaña **Botões** de la ventana de Recursos extras. |
| "Coloque uma chave…" al transcribir | Pon una clave de Gemini u OpenAI en la pestaña **IA**. |
| Traducción no disponible | Tu Chrome no tiene el traductor integrado, o no para ese idioma. Actualiza Chrome, o pon una clave de IA para usarla como alternativa. |
| Botones o ajustes duplicados | Hay otra extensión con las mismas funciones activa (por ejemplo, WA Web Plus). Desactiva una de las dos. |
| "Extension context invalidated" en la consola | La extensión se recargó. Recarga la pestaña de WhatsApp Web. |

## Para desarrolladores

**Archivos principales**

| Archivo | Función |
| --- | --- |
| `manifest.json` | Manifest V3. |
| `background.js` | Service worker: mensajes, transcripción y traducción por IA, recordatorios de tareas. |
| `content.js` | Puente entre la extensión y la página; inyecta `inject.js` y `wa-tools-page.js`. |
| `inject.js` | Se ejecuta en la página; lee grupos y chats de los módulos internos de WhatsApp Web. |
| `folders-core.js` | Datos y reglas de las carpetas, compartido por la página y el panel lateral. |
| `wa-folders.js` / `.css` | Carpetas dentro de WhatsApp Web. |
| `wa-tools.js` / `.css` | Botones extra, ventana de ajustes, difuminados. |
| `wa-tools-page.js` | Se ejecuta en la página: acciones de los botones y modo privado. |
| `sidebar.*`, `folders.*` | Panel lateral y su pestaña **Pastas**. |

**Build:** `npm run build` copia la extensión en `build/` (el paso del ZIP necesita el comando `zip`). Para desarrollar, carga la propia carpeta del repositorio con **Cargar descomprimida**.

El historial de cambios está en [CHANGELOG.md](CHANGELOG.md). [INSTALLATION.md](INSTALLATION.md) y [USAGE_GUIDE.md](USAGE_GUIDE.md) son guías del proyecto original y solo describen el panel lateral.

## Créditos y licencia

- Proyecto original: [bioenable/whatsapp-web-chrome-extension](https://github.com/bioenable/whatsapp-web-chrome-extension).
- [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js), usado como referencia de los módulos internos de WhatsApp Web.
- Iconos: [Material Icons](https://fonts.google.com/icons) (Apache 2.0).

Licencia **Apache License 2.0**: ver [LICENSE](LICENSE).
