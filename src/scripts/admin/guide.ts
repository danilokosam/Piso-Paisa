import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import { byId } from './common';

function tour(steps: DriveStep[], finish?: () => void) {
  driver({
    steps,
    showProgress: true,
    progressText: '{{current}} de {{total}}',
    nextBtnText: 'Siguiente',
    prevBtnText: 'Atrás',
    doneBtnText: 'Listo',
    closeBtnLabel: 'Cerrar guía',
    popoverClass: 'paisa-guide',
    stageRadius: 14,
    stagePadding: 6,
    disableActiveInteraction: true,
    animate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    onDestroyed: () => finish?.(),
  }).drive();
}

export function dashboardGuide() {
  const key = 'piso-paisa:guia:inicio:1';
  const welcome = byId('welcome');
  try {
    welcome.hidden = !!localStorage.getItem(key);
  } catch {
    welcome.hidden = false;
  }
  function dismiss() {
    welcome.hidden = true;
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* Storage is optional. */
    }
  }
  function start() {
    dismiss();
    const steps: DriveStep[] = [
      {
        element: '#create-link',
        popover: {
          title: 'Crea tu anuncio',
          description:
            'Pulsa Nuevo apartamento. Te pediremos los datos en cinco pasos y podrás revisar todo antes de guardar.',
        },
      },
    ];
    const row = document.querySelector('#list-rows tr');
    if (row) {
      steps.push({
        element: row,
        popover: {
          title: 'Gestiona cada apartamento',
          description:
            'Usa Editar para corregir datos o fotos. Para cambiar el estado, elige uno y pulsa Aplicar. Eliminar borra el anuncio y sus fotos.',
        },
      });
    } else if (!byId('list-empty').hidden) {
      steps.push({
        element: '#list-empty h2',
        popover: {
          title: 'Aquí verás tus apartamentos',
          description:
            'Después de guardar, aquí podrás editar cada anuncio y cambiar su estado. Los borradores son privados.',
        },
      });
    }
    steps.push(
      {
        ...(byId('publish-status').hidden ? {} : { element: '#publish-status' }),
        popover: {
          title: 'Comprueba la publicación',
          description:
            'Disponible y Reservado aparecen en la web. Los cambios tardan de uno a tres minutos. Si algo falla, pulsa Publicar ahora.',
        },
      },
      {
        element: '#guide',
        popover: {
          title: 'Siempre a mano',
          description:
            'Pulsa Ver guía cuando necesites ayuda. También tienes una guía dentro del formulario.',
        },
      },
    );
    tour(steps);
  }
  byId('skip').onclick = dismiss;
  byId('intro').onclick = start;
  byId('guide').onclick = start;
}

export function editorGuide(elements: HTMLElement[], finish: () => void) {
  const tips = [
    'Usa un título claro y describe el apartamento en español. Escribe el precio de venta, el arriendo mensual o ambos, en pesos colombianos.',
    'Selecciona el municipio y escribe el barrio. Deja sin marcar la ubicación exacta para mantener privada la dirección.',
    'Indica el tamaño y el número de habitaciones, baños y parqueaderos. Escribe 0 si no tiene parqueadero. Marca las comodidades. Si falta alguna, pulsa «Añadir detalle». Por ejemplo, escribe «Sauna» y «En la terraza del edificio». Solo se añadirá a este anuncio.',
    'Pulsa Agregar fotos y elige las imágenes. La primera será la portada. Puedes cambiarla con la estrella.',
    'Revisa los datos. Elige Borrador para guardar en privado o Disponible para publicar con al menos una foto. Termina con Guardar.',
  ];
  tour(
    elements.map((element, i) => ({
      element,
      popover: {
        title: element.querySelector('h2')?.textContent ?? '',
        description: tips[i] ?? '',
      },
    })),
    finish,
  );
}
