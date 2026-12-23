#!/bin/sh
# Builds single-file demo/index.html from src parts (TB style CSS, embedded Libre Franklin, data library, app)
cd "$(dirname "$0")" && { cat src/head.html src/base.css src/convex.css src/fonts.css; printf '</style>\n</head>\n<body>\n<header id="top"></header>\n<main id="view"></main>\n<dialog id="dlg"></dialog>\n<div id="toast" role="status" hidden></div>\n<script>\n'; cat src/data.js src/app.js; printf '\n</script>\n</body>\n</html>\n'; } > demo/index.html && wc -c demo/index.html
