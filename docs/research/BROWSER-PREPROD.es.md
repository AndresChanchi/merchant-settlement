# Cardano Preprod desde un navegador estándar

Síntesis del informe «Conexión directa de un navegador estándar a Cardano Preprod» y las pruebas de Merchant Settlement de diciembre de 2026. La [decisión de distribución](../CONNECTIVITY.md) y el [alcance cerrado](../SCOPE.md) distinguen las mediciones de las hipótesis.

## Qué significa conectarse directamente

Una página web ordinaria no puede abrir conexiones TCP arbitrarias al protocolo de pares de Cardano. El código WebAssembly tiene los mismos permisos de red que la página. [Direct Sockets](https://developer.chrome.com/docs/iwa/direct-sockets) exige una aplicación web aislada con otras condiciones de instalación. El [protocolo de red de Cardano](https://docs.cardano.org/about-cardano/explore-more/cardano-network/networking-protocol) también distingue entre comunicación con pares y con clientes locales.

Un nodo o proveedor sí puede ofrecer una interfaz web. [Ogmios](https://ogmios.dev/) ofrece un puente por WebSocket. Los avances en [Cardano RPC](https://github.com/IntersectMBO/cardano-api/blob/master/cardano-rpc/CHANGELOG.md) permiten estudiar otras interfaces. HTTP/2 y TLS por sí solos no prueban que un navegador pueda consumir una interfaz gRPC ni que exista un servicio público de Preprod con permisos para el origen de Irys.

## Qué se midió

| Prueba | Resultado | Lo que permite concluir |
| --- | --- | --- |
| [Publicación corregida](../../evidence/verification/irys-ec805da.json) | 58 archivos verificados | Se resolvió el problema de distribución observado. Se desconoce la causa interna de los 404 anteriores. |
| Windows, petición anónima a Koios | HTTP 200 sin cabecera CORS utilizable | Un cliente de consola podía leer el cuerpo. La página tenía restricciones adicionales. |
| Windows con credencial | Preflight y lectura correctos en curl.exe | La credencial cambiaba las condiciones de acceso. Pedírsela a cada visitante incumplía el objetivo. |
| WSL2 | Fallos intermitentes de resolución DNS | Un timeout antes de conectar no demuestra un fallo de autorización. |
| Origen real de Datasprite | Se cargó la interfaz. Sapphire e IC respondieron. La conexión a Dandelion falló durante la apertura. | No se obtuvo la identidad de red ni el slot del nodo. La prueba no identifica la causa del cierre. |
| Simulación de Ogmios | Un envío y salidas de 95 y 5 tADA | El cliente procesó el escenario simulado. No acredita un pago público. |

El navegador puede construir y firmar. La cuenta nueva aún necesita descubrir una salida disponible del patrocinador. [CIP-30](https://cips.cardano.org/cip/CIP-0030) presupone una wallet conectada y no garantiza el inventario de una dirección ajena. Una lista estática se vuelve obsoleta en cuanto se gasta una salida. Una prueba de inclusión histórica tampoco certifica por sí sola que la salida siga disponible. Sapphire autoriza el patrocinio y Cardano determina el estado de los fondos.

## Criterio reproducible para cambiar la conclusión

Desde un perfil limpio, abrir la publicación HTTPS sin extensión, servidor local, proxy de desarrollo, respuestas simuladas ni token personal. Registrar el origen efectivo después de las redirecciones. Comprobar el identificador de Preprod, la actualidad del tip y las salidas del patrocinador y del destinatario. Documentar límites y política de origen. Un error de red deja el saldo desconocido.

Solo con autorización para gastar fondos de prueba, presentar una transacción firmada una vez. Conservar su hash antes del envío. Ante una respuesta ambigua, consultar el mismo hash. Verificar la ejecución y las dos salidas exactas en Cardano. Para cubrir el comercio también hay que demostrar evaluación, pago, liquidación y retiro. Una interfaz pública reproducible que cumpla este recorrido permitiría reconsiderar la decisión.

La recomendación a los jurados es publicar un perfil de acceso web con ejemplos de Preprod, cuotas, política de origen y pruebas de compatibilidad. La experiencia del autor en otras redes orienta ese pedido. No constituye una comparación experimental de todas las cadenas.
