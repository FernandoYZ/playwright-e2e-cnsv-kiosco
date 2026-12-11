# Catálogo de casos de prueba

Plan de pruebas de **cnsv-kiosco**, organizado por **módulo › página**. Cada caso tiene un ID `MÓDULO-PÁGINA-NNN` que es también el prefijo del test en Playwright, así que se puede ejecutar uno solo con `pnpm exec playwright test -g "<ID>"`.

<!-- resumen:inicio -->
**Cobertura:** 185 de 194 casos automatizados (95 %).

| Módulo | Casos | ✅ | 🐞 | ⏳ | 📝 |
|--------|------:|---:|---:|---:|---:|
| AUTH | 36 | 35 | 1 | 0 | 0 |
| REG | 47 | 45 | 2 | 0 | 0 |
| INI | 11 | 11 | 0 | 0 | 0 |
| PAG | 44 | 42 | 2 | 0 | 0 |
| REP | 14 | 14 | 0 | 0 | 0 |
| CAT | 22 | 21 | 1 | 0 | 0 |
| FLU | 3 | 2 | 1 | 0 | 0 |
| SEG | 10 | 9 | 1 | 0 | 0 |
| PWA | 3 | 3 | 0 | 0 | 0 |
| ACC | 1 | 0 | 1 | 0 | 0 |
| VIS | 2 | 2 | 0 | 0 | 0 |
| PERF | 1 | 1 | 0 | 0 | 0 |
| **Total** | **194** | **185** | **9** | **0** | **0** |
<!-- resumen:fin -->

**Estado:** ✅ automatizado · ⏳ pendiente (si ya tiene test, va con `test.fixme` y `@pendiente` hasta que salga la release de la app que lo implementa) · 🐞 bug conocido (test con `test.fail()`) · 📝 comportamiento por definir.
**Tipo:** *happy* (el camino esperado) · *unhappy* (entradas inválidas, errores, abusos).
**Prioridad:** P1 dinero · P2 gestión de datos · P3 seguridad · P4 navegación · P5 calidad visual y accesibilidad.

---

## Auth

### Login · `/login`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| AUTH-LOG-001 | Sin sesión, cualquier pantalla redirige al login | happy | UI | P3 | ✅ |
| AUTH-LOG-002 | El editor inicia sesión y llega al inicio | happy | UI | P3 | ✅ |
| AUTH-LOG-003 | Credenciales incorrectas muestran el error y no abren sesión | unhappy | UI | P3 | ✅ |
| AUTH-LOG-004 | Un usuario inexistente recibe el mismo mensaje (no revela usuarios) | unhappy | UI | P3 | ✅ |
| AUTH-LOG-005 | 30 usuarios iniciando sesión a la vez entran todos | happy | API | P3 | ✅ |
| AUTH-LOG-006 | El usuario con espacios alrededor inicia sesión igual | happy | UI | P4 | ✅ |
| AUTH-LOG-007 | Usuario o clave vacíos: el formulario no se envía | unhappy | UI | P4 | ✅ |
| AUTH-LOG-008 | Cinco intentos fallidos bloquean el login 15 minutos aunque la clave sea correcta (con una IP propia vía `X-Forwarded-For` para no bloquear al resto de la suite) | unhappy | API | P3 | ✅ |
| AUTH-LOG-009 | Una clave con caracteres especiales (`%`, `&`, `=`, `"`) funciona y la misma clave sin su último carácter se rechaza (instancia propia: crea el usuario en su base) | happy | API | P3 | ✅ |
| AUTH-LOG-010 | Un login sin token CSRF muestra el aviso de seguridad y no abre sesión | unhappy | API | P3 | ✅ |
| AUTH-LOG-011 | Tres logins correctos y tres incorrectos a la vez desde la misma IP: los correctos entran, los incorrectos reciben 401 (no un bloqueo) y la IP sigue pudiendo entrar | unhappy | API | P2 | ✅ |
| AUTH-LOG-012 | Diez logins incorrectos a la vez desde la misma IP (mientras otras 10 personas inician sesión): a lo sumo se evalúan 5 claves y el resto recibe el bloqueo (corregido en cnsv-kiosco v1.0.8) | unhappy | API | P1 | ✅ |
| AUTH-LOG-013 | Un login correcto solo borra los intentos fallidos de ese usuario: los fallos de otro usuario desde la misma IP siguen contando para el bloqueo (corregido en cnsv-kiosco v1.0.11) | unhappy | API | P2 | ✅ |

### Cerrar sesión

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| AUTH-OUT-001 | Cerrar sesión vuelve al login (editor, desde Inicio) | happy | UI | P3 | ✅ |
| AUTH-OUT-002 | El cajero cierra sesión con «Salir» desde el Registro | happy | UI | P3 | ✅ |
| AUTH-OUT-003 | Después de cerrar sesión, el botón Atrás del navegador no muestra datos | unhappy | UI | P3 | ✅ |
| AUTH-OUT-004 | `GET /logout` (un enlace o imagen en otro sitio) no cierra la sesión: `405` | unhappy | API | P3 | ✅ |
| AUTH-OUT-005 | `POST /logout` sin token CSRF no cierra la sesión: `403` | unhappy | API | P3 | ✅ |
| AUTH-OUT-006 | Una cookie de sesión copiada antes de cerrar sesión ya no sirve después: lleva al login | unhappy | API | P3 | 🐞 |

### Permisos

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| AUTH-PER-001 | El editor puede abrir Cobranza | happy | UI | P2 | ✅ |
| AUTH-PER-002 | El cajero no puede abrir Cobranza y vuelve al Registro | unhappy | UI | P2 | ✅ |
| AUTH-PER-003 | El cajero no puede crear estudiantes | unhappy | API | P2 | ✅ |
| AUTH-PER-004 | El cajero no puede crear productos | unhappy | API | P2 | ✅ |
| AUTH-PER-005 | El cajero no ve enlaces a Inicio, Cobranza ni Cierre | unhappy | UI | P2 | ✅ |
| AUTH-PER-006 | El cajero no puede abrir el comprobante ni la gestión de pagos | unhappy | API | P2 | ✅ |
| AUTH-PER-007 | El cajero no puede abrir el Cierre del día | unhappy | API | P2 | ✅ |
| AUTH-PER-008 | El cajero no puede eliminar un pago | unhappy | API | P1 | ✅ |
| AUTH-PER-009 | El cajero ve la lista de productos sin opciones de edición, ni siquiera abriendo `?editar=` (regresión del bug corregido en cnsv-kiosco `5973ea4`) | unhappy | UI | P2 | ✅ |
| AUTH-PER-010 | Un permiso de edición quitado o dado rige desde la siguiente petición, sin volver a iniciar sesión (instancia propia: cambia el usuario en su base) | unhappy | API | P1 | ✅ |
| AUTH-PER-011 | El cajero no puede editar ni dar de baja productos o estudiantes enviando el formulario directo: vuelve al Registro y nada cambia | unhappy | API | P1 | ✅ |
| AUTH-PER-012 | El cajero no gana permisos agregando campos como `puede_editar=1` o `id_usuario=1` a un formulario | unhappy | API | P2 | ✅ |

### Sesión

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| AUTH-SES-001 | Una cookie de sesión alterada lleva al login y se borra | unhappy | API | P3 | ✅ |
| AUTH-SES-002 | Una sesión cerrada en otra pestaña pide login en el siguiente clic | unhappy | UI | P3 | ✅ |
| AUTH-SES-003 | La sesión vence a las 24 horas (instancia propia con el reloj del servidor adelantado por libfaketime) | unhappy | API | P5 | ✅ |
| AUTH-SES-004 | Iniciar sesión desde un navegador que ya trae la sesión de otro (por ejemplo, plantada) entrega una cookie nueva con los permisos del que entra; la anterior no los gana | unhappy | API | P3 | ✅ |
| AUTH-SES-005 | La sesión de un usuario eliminado lleva al login y la cookie se borra (instancia propia) | unhappy | API | P1 | ✅ |

---

## Registro

### Sectores · `/registro`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REG-SEC-001 | Muestra los sectores de estudiantes con los grados que agrupa cada uno | happy | UI | P4 | ✅ |
| REG-SEC-002 | El cajero llega al Registro después de iniciar sesión | happy | UI | P4 | ✅ |
| REG-SEC-003 | La tarjeta Profesores lleva a la lista de profesores | happy | UI | P4 | ✅ |

### Lista del sector · `/registro/{sector}`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REG-LIS-001 | Lista los estudiantes activos del sector, y solo de ese sector | happy | UI | P2 | ✅ |
| REG-LIS-003 | El buscador filtra por nombre (sin distinguir tildes) y actualiza «encontrados» | happy | UI | P4 | ✅ |
| REG-LIS-004 | Cada estudiante muestra las unidades registradas en el día («3 ítem(s)» por 2 gelatinas y 1 chaufa) | happy | UI | P2 | ✅ |
| REG-LIS-005 | El selector de día cambia la fecha de trabajo | happy | UI | P4 | ✅ |
| REG-LIS-006 | Un sector inexistente responde `404` | unhappy | API | P4 | ✅ |
| REG-LIS-007 | La lista del sector muestra «N unidades» y el resumen del día «N productos» (3 unidades y 2 productos para el mismo estudiante) | happy | UI | P4 | 🐞 |
| REG-LIS-008 | Los filtros por grado del sector muestran solo ese grado | happy | UI | P4 | ✅ |
| REG-LIS-009 | La lista de Profesores muestra solo a los profesores | happy | API | P2 | ✅ |
| REG-LIS-010 | Los sectores de estudiantes (Menor y Mayor) no muestran a los profesores | happy | API | P2 | ✅ |

### Editor de consumos · `/consumos/{id}`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REG-ED-001 | El cajero registra consumos y vuelve a la lista del sector | happy | UI | P1 | ✅ |
| REG-ED-002 | Quitar unidades no baja de cero | unhappy | UI | P1 | ✅ |
| REG-ED-003 | Bajar las unidades de un producto ya guardado deja la nueva cantidad | happy | UI | P1 | ✅ |
| REG-ED-004 | Dejar un producto en cero lo quita del día y conserva los demás | happy | UI | P1 | ✅ |
| REG-ED-006 | El cajero que abre el editor sin sector vuelve a la lista de su sector con el mensaje de guardado (regresión del bug corregido en cnsv-kiosco `65acf3e`) | happy | UI | P2 | ✅ |
| REG-ED-007 | Guardar sin token CSRF se rechaza y no escribe | unhappy | API | P3 | ✅ |
| REG-ED-008 | Guardar dos veces la misma celda deja la última cantidad, no la suma | happy | API | P1 | ✅ |
| REG-ED-009 | Bajar la cantidad guardada reemplaza el valor | happy | API | P1 | ✅ |
| REG-ED-010 | Cantidad cero elimina el consumo del día | happy | API | P1 | ✅ |
| REG-ED-011 | Una cantidad negativa se rechaza y no cambia lo guardado | unhappy | API | P1 | ✅ |
| REG-ED-012 | Una cantidad mayor a 999 se rechaza y no cambia lo guardado | unhappy | API | P1 | ✅ |
| REG-ED-013 | Dos cajeros guardando la misma celda a la vez dejan uno de los dos valores, sin errores | unhappy | API | P1 | ✅ |
| REG-ED-014 | Escribir la cantidad a mano actualiza el total y se guarda | happy | UI | P2 | ✅ |
| REG-ED-015 | Una cantidad decimal, negativa o mayor a 999 escrita a mano no se envía | unhappy | UI | P1 | ✅ |
| REG-ED-017 | Un producto dado de baja no aparece en el editor | unhappy | UI | P2 | ✅ |
| REG-ED-018 | Un estudiante dado de baja muestra el aviso y no permite guardar | unhappy | UI | P2 | ✅ |
| REG-ED-019 | Registrar consumos en un día pasado | happy | UI | P1 | ✅ |
| REG-ED-020 | «Cancelar y Volver» no guarda los cambios | unhappy | UI | P2 | ✅ |
| REG-ED-021 | Doble clic en «Guardar Cambios» guarda una sola vez | unhappy | UI | P1 | ✅ |
| REG-ED-022 | El editor de un estudiante inexistente responde `404` | unhappy | API | P4 | ✅ |
| REG-ED-023 | Si el precio de un producto cambió, al editar la celda las unidades ya registradas conservan su precio y solo las nuevas toman el vigente | unhappy | API | P1 | 🐞 |
| REG-ED-024 | Un consumo del domingo hace aparecer el domingo en la tabla semanal | happy | UI | P2 | ✅ |
| REG-ED-025 | Lo consumido de un producto dado de baja aparece en «Histórico» y se puede reducir, con su precio de venta | happy | UI | P1 | ✅ |
| REG-ED-026 | Lo consumido de un producto dado de baja no se puede aumentar (ni saltándose la interfaz) | unhappy | API | P1 | ✅ |
| REG-ED-027 | Un consumo con fecha futura se rechaza y no se guarda; la fecha de hoy sí se acepta | unhappy | API | P1 | ✅ |
| REG-ED-028 | El total del editor separa los miles mientras se cambian las cantidades: 250 × S/ 4 muestra «1,000.00» | happy | UI | P3 | ✅ |
| REG-ED-029 | Dos cajeros con el editor del mismo estudiante abierto a la vez no se pisan: si uno sube la gelatina y el otro agrega un keke, quedan las dos ventas (cnsv-kiosco v1.0.7) | unhappy | API | P1 | ✅ |
| REG-ED-030 | Reenviar el mismo formulario del editor (reintento tras un corte de red) no suma la venta dos veces y avisa «Ese consumo ya estaba guardado: no se guardó de nuevo» | unhappy | API | P1 | ✅ |
| REG-ED-031 | Un formulario del editor con un token inválido no guarda nada y avisa «El formulario venció y el consumo no se guardó: vuelve a abrir al estudiante y regístralo» | unhappy | API | P2 | ✅ |
| REG-ED-032 | El consumo de un profesor se guarda y vuelve a la lista de Profesores | happy | UI | P1 | ✅ |

### Resumen del día · `/resumen/{sector}`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REG-RES-001 | El resumen del día muestra lo registrado por estudiante | happy | UI | P1 | ✅ |
| REG-RES-002 | «Total por producto» suma lo de todos los estudiantes del día | happy | UI | P1 | ✅ |
| REG-RES-003 | Un día sin consumos muestra «Sin consumos registrados» | happy | UI | P4 | ✅ |
| REG-RES-004 | El selector de día muestra el resumen de otro día | happy | UI | P4 | ✅ |
| REG-RES-005 | El resumen de Profesores lista solo los consumos de profesores | happy | API | P3 | ✅ |

---

## Inicio

### Tabla semanal · `/`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| INI-SEM-001 | Muestra los consumos de cada día (productos y total del día) en la fila del estudiante | happy | UI | P1 | ✅ |
| INI-SEM-002 | La deuda anterior suma las semanas previas menos sus pagos | happy | UI | P1 | ✅ |
| INI-SEM-003 | Solo los pagos de la semana se restan del total (un abono de otra semana no cuenta) | happy | UI | P1 | ✅ |
| INI-SEM-004 | El subtotal es la suma de los días y el total = subtotal + deuda anterior − pagos | happy | UI | P1 | ✅ |
| INI-SEM-005 | Semana anterior y siguiente navegan correctamente | happy | UI | P4 | ✅ |
| INI-SEM-006 | El filtro por grado muestra solo ese grado | happy | UI | P4 | ✅ |
| INI-SEM-007 | El domingo aparece solo si tiene consumos | happy | UI | P4 | ✅ |
| INI-SEM-008 | En el celular cada celda muestra su día (el encabezado sale de la pantalla al bajar); en desktop no | happy | UI | P3 | ✅ |
| INI-SEM-009 | El nombre de un producto no se parte a mitad de palabra en la celda del día («Salchipapa» en una sola línea) | happy | UI | P3 | ✅ |
| INI-SEM-010 | Un saldo a favor se muestra «S/ 2.00 a favor» en verde, y la semana siguiente lo arrastra en «D Ante», nunca un monto negativo | happy | UI | P1 | ✅ |
| INI-SEM-011 | La pestaña «Profesores» muestra solo a los profesores con su consumo de la semana | happy | UI | P2 | ✅ |

---

## Pagos

### Gestión de pagos · `/pagos/{id}`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| PAG-GES-001 | El mismo formulario de pago enviado 10 veces a la vez registra un solo pago | unhappy | API | P1 | ✅ |
| PAG-GES-002 | Registrar un abono lo muestra en los pagos de la semana | happy | UI | P1 | ✅ |
| PAG-GES-003 | El abono reduce la deuda del estudiante | happy | UI | P1 | ✅ |
| PAG-GES-004 | Eliminar un abono lo quita y la deuda vuelve a subir | happy | UI | P1 | ✅ |
| PAG-GES-005 | Un monto de 0 se rechaza sin registrar | unhappy | API | P1 | ✅ |
| PAG-GES-006 | Un monto negativo se rechaza sin registrar | unhappy | API | P1 | ✅ |
| PAG-GES-007 | Un monto que redondea a 0.00 (`0.001`) se rechaza (regresión del bug corregido en v1.0.1) | unhappy | API | P1 | ✅ |
| PAG-GES-008 | Un monto con coma decimal (`7,50`) se registra como 7.50 | happy | API | P1 | ✅ |
| PAG-GES-009 | Un monto con letras o símbolo de moneda (`S/ 5`) se rechaza | unhappy | API | P1 | ✅ |
| PAG-GES-010 | Un monto mayor a 100 000 se rechaza | unhappy | API | P1 | ✅ |
| PAG-GES-011 | Una fecha de pago inválida se rechaza | unhappy | API | P1 | ✅ |
| PAG-GES-012 | Reenviar un formulario ya usado (mismo token) no duplica el pago | unhappy | API | P1 | ✅ |
| PAG-GES-013 | Registrar sin token CSRF se rechaza y no escribe | unhappy | API | P3 | ✅ |
| PAG-GES-014 | Doble clic en «Registrar Abono» registra un solo pago | unhappy | UI | P1 | ✅ |
| PAG-GES-015 | Eliminar un pago que ya no existe no rompe la pantalla | unhappy | API | P2 | ✅ |
| PAG-GES-016 | Dos editores eliminando el mismo pago a la vez no producen errores | unhappy | API | P2 | ✅ |
| PAG-GES-017 | Un monto con notación científica (`1e3`) se rechaza sin registrar | unhappy | API | P1 | 🐞 |
| PAG-GES-018 | Un monto con más de dos decimales (`1.999`) se rechaza sin registrar | unhappy | API | P1 | 🐞 |
| PAG-GES-019 | Un monto inválido no gasta el formulario: corregido, se registra con el mismo token | unhappy | API | P1 | ✅ |
| PAG-GES-020 | Pagar de más muestra el saldo actual «S/ 2.00 a favor» en verde, nunca un monto negativo | happy | UI | P1 | ✅ |
| PAG-GES-021 | Un abono con fecha futura se rechaza sin registrar; la fecha de hoy sí se acepta | unhappy | API | P1 | ✅ |
| PAG-GES-022 | Un formulario con un token que el servidor no emitió no registra el abono y avisa «El formulario venció y el abono no se guardó…» | unhappy | API | P1 | ✅ |
| PAG-GES-023 | Un formulario de pago cargado antes de un reinicio de la app no registra el abono y avisa que venció (instancia propia que se reinicia) | unhappy | API | P1 | ✅ |
| PAG-GES-024 | Un abono de mil o más se muestra con separador de miles: «S/ 1,500.00» | happy | API | P3 | ✅ |
| PAG-GES-025 | Un pago no se puede eliminar desde la ruta de otro estudiante (`/pagos/A/{pago de B}/eliminar` → 404 y el pago sigue) | unhappy | API | P1 | ✅ |
| PAG-GES-026 | Un abono a un profesor descuenta su deuda | happy | UI | P1 | ✅ |
| PAG-GES-027 | «Volver» desde los pagos de un profesor regresa a la pestaña «Profesores» | happy | UI | P4 | ✅ |

### Comprobante · `/comprobante/{id}`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| PAG-COM-001 | Total a pagar = deuda anterior + consumos de la semana − pagos de la semana | happy | UI | P1 | ✅ |
| PAG-COM-002 | Los montos coinciden con la tabla semanal | happy | UI | P1 | ✅ |
| PAG-COM-003 | Una semana sin movimientos muestra ceros | happy | UI | P2 | ✅ |
| PAG-COM-004 | El período de una semana dentro de un mes es correcto | happy | UI | P2 | ✅ |
| PAG-COM-005 | Una semana que cruza dos meses nombra ambos meses («30/Noviembre-5/Diciembre/2026») | happy | UI | P2 | ✅ |
| PAG-COM-006 | Abierto desde Cobranza, «Volver» lleva a Cobranza | happy | UI | P4 | ✅ |
| PAG-COM-007 | Los botones de compartir y copiar están disponibles | happy | UI | P4 | ✅ |
| PAG-COM-008 | La nota de venta (la imagen que se comparte con la familia) coincide con la captura de referencia, sin la fila del cliente | happy | UI | P5 | ✅ |
| PAG-COM-009 | Pagar de más muestra «Saldo a favor: S/ 2.00» en el comprobante y «Saldo a favor anterior: - S/ 2.00» la semana siguiente, nunca un monto negativo | unhappy | UI | P1 | ✅ |
| PAG-COM-010 | Una semana que cruza de año nombra ambos años («29/Diciembre/2025-3/Enero/2026») y arrastra la deuda del año anterior | happy | UI | P1 | ✅ |
| PAG-COM-011 | Donde el navegador no puede compartir archivos ni copiar imágenes, «Compartir» no aparece y «Copiar» descarga la nota de venta como PNG | unhappy | UI | P4 | ✅ |
| PAG-COM-012 | Donde el navegador puede compartir archivos, «Compartir» envía la imagen PNG con el mensaje «Nota de venta semanal de…» | happy | UI | P4 | ✅ |
| PAG-COM-013 | El comprobante de un profesor dice «Tipo: Profesor» en lugar del grado | happy | UI | P3 | ✅ |
| PAG-COM-014 | Las flechas ‹ › abren el comprobante de la semana anterior y de la siguiente, conservando el grado | happy | UI | P2 | ✅ |
| PAG-COM-015 | Abierto desde Cobranza, después de cambiar de semana «Volver» sigue llevando a Cobranza | happy | UI | P3 | ✅ |
| PAG-COM-016 | En la semana actual no hay flecha para avanzar a una semana futura | happy | UI | P3 | ✅ |
| PAG-COM-017 | Las flechas no forman parte de la imagen del comprobante | happy | UI | P3 | ✅ |
---

## Reportes

### Cobranza · `/cobranza`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REP-COB-001 | Solo aparecen los estudiantes con deuda | happy | UI | P1 | ✅ |
| REP-COB-002 | Están ordenados de mayor a menor deuda | happy | UI | P1 | ✅ |
| REP-COB-003 | Quien paga toda su deuda sale de la lista | happy | UI | P1 | ✅ |
| REP-COB-004 | El mensaje para compartir incluye el nombre, el grado y el monto | happy | UI | P2 | ✅ |
| REP-COB-005 | Un estudiante con saldo a favor no aparece | happy | UI | P1 | ✅ |
| REP-COB-006 | Un estudiante dado de baja con deuda sigue en Cobranza marcado «Dado de baja» y su deuda suma en el «Total por cobrar» | unhappy | UI | P1 | ✅ |
| REP-COB-007 | El «Total por cobrar» es la suma de las deudas de las tarjetas (un saldo a favor no le resta), «N con deuda» es su cantidad, y lo mismo al filtrar por grado | happy | UI | P1 | ✅ |
| REP-COB-008 | El filtro «Profesores» muestra solo a los profesores con deuda | happy | UI | P2 | ✅ |
| REP-COB-009 | El mensaje para compartir de un profesor va dirigido a él | happy | UI | P3 | ✅ |

### Cierre del día · `/cierre`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| REP-CIE-001 | «Vendido» es la suma de los consumos del día | happy | API | P1 | ✅ |
| REP-CIE-002 | «Cobrado» es la suma de los pagos del día, y se listan | happy | API | P1 | ✅ |
| REP-CIE-003 | El desglose por sector y producto suma lo mismo que el total | happy | API | P1 | ✅ |
| REP-CIE-004 | Un día sin movimientos muestra ceros | happy | UI | P2 | ✅ |
| REP-CIE-005 | Lo vendido a profesores se muestra aparte y Menor + Mayor + Profesores suman lo vendido | happy | API | P1 | ✅ |

---

## Catálogos

### Estudiantes · `/estudiantes`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| CAT-EST-001 | Dar de alta un estudiante lo muestra en la lista de su sector | happy | UI | P2 | ✅ |
| CAT-EST-002 | Nombres y apellidos son obligatorios (vacíos: el formulario no se envía; solo espacios: el servidor lo rechaza) | unhappy | UI | P2 | ✅ |
| CAT-EST-003 | Más de 100 caracteres se rechaza | unhappy | API | P2 | ✅ |
| CAT-EST-004 | Tildes, ñ, apóstrofes y guiones se guardan y se muestran bien | happy | UI | P2 | ✅ |
| CAT-EST-005 | Cambiar de grado lo mueve de sector. En local también verifica la base. | happy | UI | P2 | ✅ |
| CAT-EST-006 | Dar de baja lo saca del Registro. En local también verifica la base. | happy | UI | P2 | ✅ |
| CAT-EST-007 | Reactivarlo lo devuelve al Registro. En local también verifica la base. | happy | UI | P2 | ✅ |
| CAT-EST-008 | Un grado inexistente se rechaza | unhappy | API | P2 | ✅ |
| CAT-EST-009 | Dar de baja a un estudiante mientras un cajero le registra consumos no produce errores | unhappy | API | P2 | ✅ |
| CAT-EST-010 | Un nombre con saltos de línea o caracteres de control se rechaza; los espacios de los extremos se recortan | unhappy | API | P2 | 🐞 |
| CAT-EST-011 | Un estudiante con el mismo nombre y grado que otro (sin distinguir mayúsculas ni espacios) se rechaza | unhappy | API | P2 | ✅ |
| CAT-EST-012 | Dar de alta un profesor eligiendo «Profesor» en lugar del grado lo muestra en la lista de Profesores del Registro | happy | UI | P2 | ✅ |
| CAT-EST-013 | Un profesor con el mismo nombre que otro profesor (sin distinguir mayúsculas ni espacios) se rechaza | unhappy | API | P2 | ✅ |
| CAT-EST-014 | Un profesor puede llamarse igual que un estudiante | happy | API | P2 | ✅ |
| CAT-EST-015 | El filtro «Profesores» muestra solo a los profesores | happy | UI | P3 | ✅ |
| CAT-EST-016 | Agregar `tipo=profesor` al formulario no convierte a un estudiante en profesor: lo decide el grado elegido | unhappy | API | P2 | ✅ |

### Productos · `/productos`

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| CAT-PRO-001 | Dar de alta un producto lo muestra en el editor de consumos | happy | UI | P2 | ✅ |
| CAT-PRO-002 | Un precio inválido (0, negativo, letras, `0.001`) se rechaza | unhappy | API | P1 | ✅ |
| CAT-PRO-003 | El nombre es obligatorio y admite hasta 100 caracteres | unhappy | API | P2 | ✅ |
| CAT-PRO-004 | Dar de baja un producto ya no permite venderlo (sin «Agregar») y conserva los consumos ya registrados | happy | UI | P2 | ✅ |
| CAT-PRO-005 | Reactivarlo lo devuelve al editor | happy | UI | P2 | ✅ |
| CAT-PRO-006 | Un producto con el mismo nombre que otro activo (sin distinguir mayúsculas ni espacios) se rechaza | unhappy | API | P2 | ✅ |

---

## Flujos (transversal)

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| FLU-CON-001 | Un consumo que registra el cajero en el editor y un abono del editor cuadran en el resumen del día, la tabla semanal, Cobranza, la gestión de pagos y el comprobante | happy | UI | P1 | ✅ |
| FLU-PRO-001 | Alta, edición y baja de un profesor por la pantalla: en cada paso la base guarda lo mismo que se ve (`tipo` profesor, sin grado, activo/inactivo; lee la base en modo solo lectura, solo local) | happy | UI | P2 | ✅ |
| FLU-ZON-001 | «Hoy» es el día de Perú aunque el servidor esté en otra zona horaria: el editor abre en la fecha de Perú y el abono propone el lunes de esa semana (levanta una instancia extra con `TZ` hostil; solo local) | unhappy | API | P1 | 🐞 |

---

## Seguridad (transversal)

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| SEG-XSS-001 | Un estudiante llamado `<script>…</script>` se muestra escapado en Registro, editor, resumen, comprobante y cobranza | unhappy | UI | P3 | ✅ |
| SEG-XSS-002 | Un producto con HTML en el nombre se muestra escapado | unhappy | UI | P3 | ✅ |
| SEG-COO-001 | La cookie de sesión es `HttpOnly` y `SameSite=Lax` | happy | API | P3 | ✅ |
| SEG-CAB-001 | Las páginas se sirven con `Cache-Control: no-store` y los estáticos versionados con caché larga | happy | API | P3 | ✅ |
| SEG-URL-001 | Un `?fecha=` hostil (`<script>`, inyección SQL, emoji) no rompe ninguna pantalla ni se refleja | unhappy | API | P3 | ✅ |
| SEG-URL-002 | Un `?fecha=` fuera de 2020–2100 (`0000-01-01`, `9999-12-31`) se rechaza | unhappy | API | P3 | 🐞 |
| SEG-URL-003 | Un `?grado=` hostil (`<script>`, inyección SQL, emoji, grado inexistente) no rompe Inicio, Estudiantes, Cobranza, comprobante ni pagos, ni se refleja | unhappy | API | P3 | ✅ |
| SEG-RUT-001 | Salir de `/public` con `../` codificado no entrega archivos del servidor (404) | unhappy | API | P2 | ✅ |
| SEG-RUT-002 | La base de datos, los backups, `.env`, `.git/config` y la configuración no se pueden descargar (404 con sesión; nunca 200 sin ella) | unhappy | API | P1 | ✅ |
| SEG-DOS-001 | Un formulario de 5 MB se rechaza con 413 y la app sigue respondiendo (solo ambiente local) | unhappy | API | P3 | ✅ |

---

## PWA y calidad

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| PWA-INS-001 | La app es instalable: el manifest declara nombre, inicio, modo app e íconos de 192 y 512 (y maskable), y el service worker queda activo en todo el sitio | happy | UI | P4 | ✅ |
| PWA-INS-002 | Los íconos del manifest son PNG reales con las dimensiones que declaran; el favicon y el ícono de iOS son PNG cuadrados | happy | API | P4 | ✅ |
| PWA-INS-003 | Sin conexión se muestra «Sin conexión» con «Reintentar», nunca saldos guardados de antes; al volver la conexión, «Reintentar» recarga los datos | unhappy | UI | P4 | ✅ |
| ACC-AXE-001 | Login, Registro y editor sin violaciones de accesibilidad `serious` ni `critical` (con `@axe-core/playwright`). Hoy falla el contraste de la paleta estilo iOS (`#007aff`, `#8e8e93`, `#99a1af`) | happy | UI | P5 | 🐞 |
| VIS-MOV-001 | En celular ninguna pantalla tiene desplazamiento horizontal: ningún elemento se sale del ancho, salvo dentro de un contenedor con scroll propio (11 pantallas con datos, más el login) | happy | UI | P5 | ✅ |
| VIS-MOV-002 | En celular ninguna tarjeta recorta ni corre su contenido: ningún contenedor con `overflow: hidden` tiene contenido más ancho que él, salvo texto cortado con puntos suspensivos (las mismas 11 pantallas con datos) | unhappy | UI | P5 | ✅ |

---

## Rendimiento (baja prioridad)

| ID | Caso | Tipo | Nivel | Prioridad | Estado |
|----|------|------|-------|-----------|--------|
| PERF-CAR-001 | 30 usuarios a la vez: sin errores, p95 bajo 500 ms y memoria de la app bajo 100 MB | happy | API | P5 | ✅ |

---

## IDs retirados

Casos que se quitaron por repetir lo que ya prueba otro. Sus IDs no se reutilizan:

| Caso | Lo cubre |
|------|----------|
| REG-ED-005 | REG-ED-004 (guardar un producto en cero desde la UI) y REG-ED-010 (todo en cero saca al estudiante del resumen) |
| REG-ED-016 | REG-ED-015, que ahora incluye 1000 (máximo 999) |
| REG-LIS-002 | CAT-EST-006 (dar de baja lo saca del Registro de su sector) |

---

## Decisiones de comportamiento

No queda ningún comportamiento por definir (📝). Estas decisiones, tomadas el 2026-11-29, convirtieron casos 📝 en ⏳: la app todavía hace lo de «Antes» y sus tests esperan la release que implemente la decisión.

| Caso | Antes | Decisión |
|------|-------|----------|
| REG-ED-023 | Editar una celda reprecia todas sus unidades al precio vigente | Cada unidad conserva el precio con que se registró; solo las nuevas toman el vigente |
| PAG-GES-017 | `1e3` se acepta como 1000 | Se rechaza la notación científica |
| PAG-GES-018 | `1.999` se redondea a 2.00 | Se rechazan más de dos decimales |
| CAT-EST-010 | Se aceptan saltos de línea y caracteres de control en nombres | Se rechazan; los espacios de los extremos se recortan |
| REP-COB-006 | Dar de baja a un estudiante con deuda la saca de Cobranza y del «Total por cobrar» | Sigue en Cobranza marcado «Dado de baja» y su deuda suma en el total |
| CAT-EST-011 | Un estudiante se puede registrar dos veces con el mismo nombre y grado | Se rechaza el duplicado (sin distinguir mayúsculas ni espacios) |
| CAT-PRO-006 | Dos productos con el mismo nombre y distinto precio se ven iguales en el editor | Se rechaza el nombre repetido entre productos activos |
| REG-LIS-007 | «3 ítem(s)» en la lista del sector (unidades) y «2 ítem(s)» en el resumen (productos) | Se mantienen los criterios y cambian las etiquetas: «3 unidades» / «2 productos» |
| ACC-AXE-001 | — | Se agrega `@axe-core/playwright`; falla solo con violaciones `serious` o `critical` |
| SEG-URL-002 | `?fecha=0000-01-01` y `9999-12-31` se aceptan | Se limita `?fecha=` a 2020–2100 |
| REG-ED-027 · PAG-GES-021 | Se aceptan consumos y abonos con fecha futura; Cobranza ya los cuenta (deuda y «Último pago») mientras Pagos y el comprobante de la semana no | Se rechazan: consumos y abonos solo hasta hoy |
| FLU-ZON-001 | «Hoy» sale de la zona horaria del servidor: en uno en UTC, de 19:00 a 24:00 de Perú todo se registra en el día siguiente | La app usa siempre `America/Lima` |
| AUTH-OUT-006 | Cerrar sesión solo borra la cookie del navegador; una copia sigue valiendo hasta 24 h (la sesión no se guarda en el servidor) | Cerrar sesión invalida la cookie en el servidor |
