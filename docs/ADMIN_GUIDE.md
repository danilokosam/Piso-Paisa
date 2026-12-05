# Guía del administrador

Esta guía explica cómo publicar y mantener los apartamentos en **Piso-Paisa**. No necesitas
saber nada técnico: todo se hace desde el navegador, en el computador o en el celular.

## 1. Entrar al panel

1. Abre **https://piso-paisa.pages.dev/admin/** (guárdala en favoritos).
2. Escribe tu correo y tu contraseña y pulsa **Entrar**.
3. Verás la lista de apartamentos. Para salir, pulsa **Cerrar sesión** (arriba a la derecha).

> Si aparece «Este usuario no es administrador», tu cuenta todavía no tiene permiso: pídele a
> quien instaló el sitio que te agregue.

## 2. Crear un apartamento

Pulsa **Nuevo apartamento** y llena el formulario. Los campos marcados como «opcional» se
pueden dejar vacíos.

- **Textos**: título y descripción en español (obligatorios). El inglés es opcional; si lo dejas
  vacío, la versión en inglés del sitio muestra el texto en español.
- **Precios (COP)**: escribe al menos uno, venta o arriendo (puedes poner los dos). Escribe el
  número con o sin puntos: `450.000.000` y `450000000` valen lo mismo.
- **Ubicación**: municipio y barrio. La **dirección es privada**: nunca se publica. Si no marcas
  «Mostrar la ubicación exacta», el mapa del sitio solo muestra el barrio.
- **Características y comodidades**: estrato, área, habitaciones, baños, etc. Marca las
  comodidades que tenga (ascensor, piscina…).
- **Información adicional**: datos libres que no estén en el formulario, por ejemplo
  «Vista: a la ciudad». Usa **Agregar campo** para cada uno.

Al final elige el **Estado** (ver punto 4) y pulsa **Guardar**. Si algo falta, el campo se marca
en rojo con la explicación.

## 3. Fotos

- Pulsa **Agregar fotos** y elige una o varias (hasta 30). Sirven las fotos del celular, también
  las de iPhone.
- Las fotos se achican y se optimizan **en tu dispositivo** antes de subirlas, y se les borra la
  ubicación GPS. Puede tardar unos segundos por foto.
- La **primera foto es la portada**: la que se ve en el catálogo y cuando alguien comparte el
  enlace por WhatsApp. Para cambiarla, pulsa **Usar como portada** en otra foto.
- Ordénalas con las flechas ↑ ↓ y quita las que no quieras con **Quitar**.
- Consejos: fotos horizontales, con buena luz, primero la sala o la vista más bonita.

## 4. Estados de un apartamento

| Estado         | ¿Se ve en el sitio?             | Cuándo usarlo                                    |
| -------------- | ------------------------------- | ------------------------------------------------ |
| **Borrador**   | No                              | Mientras lo preparas, o para ocultarlo un tiempo |
| **Disponible** | Sí                              | Listo para ofrecer                               |
| **Reservado**  | Sí, con la etiqueta «Reservado» | Hay un negocio en curso                          |
| **Vendido**    | No                              | Se vendió (solo si tenía precio de venta)        |
| **Arrendado**  | No                              | Se arrendó (solo si tenía precio de arriendo)    |

Puedes cambiar el estado desde la lista (menú + **Aplicar**) sin abrir el apartamento. Un
apartamento vendido o arrendado siempre puede volver a **Disponible**.

## 5. Publicación: cuándo se ven los cambios

El sitio público se actualiza **solo** cada vez que guardas, cambias un estado o eliminas. Tarda
**entre 1 y 3 minutos**. Arriba de la lista verás un aviso:

- **«Publicando los cambios…»**: espera un par de minutos y recarga el sitio.
- **«Sitio publicado: …»**: todo está al día.
- **«Hay cambios que todavía no están en el sitio público»**: pulsa **Publicar ahora**. Pasa si
  guardaste dos veces muy seguido o si hubo un problema de conexión.

## 6. Editar o eliminar

- **Editar**: en la lista, pulsa **Editar**, cambia lo que necesites y **Guardar**. La dirección
  web del apartamento no cambia aunque cambies el título, así que los enlaces compartidos siguen
  funcionando.
- **Ver en el sitio**: abre la página pública del apartamento (solo si está publicado).
- **Eliminar**: borra el apartamento **y sus fotos para siempre**. Te pedirá confirmación. Si solo
  quieres ocultarlo, mejor cámbialo a **Borrador**.

## 7. Problemas frecuentes

| Qué pasa                                         | Qué hacer                                                                     |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| Olvidé la contraseña                             | Pide a quien instaló el sitio que la restablezca desde Supabase.              |
| «No se pudo reducir la foto a menos de 200 KB»   | Prueba con otra foto o tómala de nuevo con menos zoom digital.                |
| «Este navegador no puede leer la foto»           | Pasa la foto a JPG (en iPhone: Ajustes → Cámara → Formatos → Más compatible). |
| Guardé pero el sitio no cambia                   | Espera 3 minutos; si el aviso dice «Hay cambios…», pulsa **Publicar ahora**.  |
| «Tu usuario no tiene permiso para hacer cambios» | La sesión expiró o la cuenta perdió permisos: cierra sesión y entra de nuevo. |

Para todo lo técnico (dominio, copias de seguridad, cuentas) ver
[DEPLOYMENT.md](DEPLOYMENT.md).
