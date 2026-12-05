-- Publicación inicial. Ejecutar en Mesones con un único administrador activo.
-- Los identificadores estables conservan los enlaces al repetir la operación.
with editor as (
  select id from public.editor_profiles
  where active and role = 'admin'
    and (select count(*) from public.editor_profiles where active and role = 'admin') = 1
), edition (id, title, excerpt, content, category, image_url, featured) as (
  values
    (
      'e5202621-1000-4000-8000-000000000001'::uuid,
      'Conexión Estudiantil reúne cinco ediciones del periódico escolar',
      'Radio CODESCA destacó el periódico de Los Mesones, un proyecto en el que estudiantes cuentan historias de su vereda.',
      E'Conexión Estudiantil nació en las aulas de la Institución Educativa Rural Los Mesones, en Teorama. Radio CODESCA registró en su agenda una actividad del 30 de noviembre dedicada a las cinco ediciones del periódico.\n\nLa emisora describe un proyecto liderado por estudiantes y acompañado por sus docentes. Las crónicas y los reportajes permiten contar la vida de la comunidad desde la voz de quienes la conocen de cerca.\n\n¿Hay una historia de tu sede que debería contarse? Piensa en qué pasó, por qué importa y a quién podrías entrevistar. Puedes enviar tu idea desde «Proponer una historia» en el periódico.',
      'comunidad',
      './assets/portada-periodismo.webp',
      true
    ),
    (
      'e5202621-1000-4000-8000-000000000002'::uuid,
      'Los Mesones, una historia de educación rural en Teorama',
      'Un repaso al recorrido de la institución y a los símbolos que hoy identifican a su comunidad educativa.',
      E'Radio CODESCA dedicó un espacio a la historia de Los Mesones. Su reseña recorre más de cuatro décadas de servicio educativo y cuenta cómo la organización de las sedes ayudó a consolidar la identidad de la institución.\n\nSegún la emisora, en 2023 el Centro Educativo Rural pasó a ser Institución Educativa Rural Los Mesones. La reseña también recuerda cómo se construyeron sus símbolos, entre ellos la bandera blanca y azul y el escudo que hoy identifica al colegio.\n\nEsta nota recoge un relato publicado por Radio CODESCA. La fotografía que la acompaña pertenece al archivo institucional del portal.',
      'institucional',
      './assets/foto-estudiantes.jpg',
      false
    ),
    (
      'e5202621-1000-4000-8000-000000000003'::uuid,
      'Tres ideas para leer en familia',
      'Una guía para conversar, imaginar otros finales y convertir una lectura corta en un momento para compartir.',
      E'Una investigación de la Fundación Universitaria Los Libertadores sobre la sede Piedras de Moler estudió cómo vincular a las familias al aprendizaje de la lectura y la escritura. A partir de ese tema, proponemos tres actividades sencillas para hacer en casa.\n\n1. Antes de leer, miren la portada y hagan una apuesta: ¿de qué tratará la historia?\n\n2. Durante la lectura, hagan una pausa y pregunten: ¿qué harías tú si fueras ese personaje? También pueden alternarse para leer en voz alta.\n\n3. Al terminar, inventen otro final. Pueden contarlo, escribirlo en una hoja o dibujarlo.\n\nEstas son sugerencias para las familias. Cada quien puede adaptarlas al tiempo y a los materiales que tenga a mano.',
      'academico',
      './assets/portada-lectura.webp',
      false
    )
)
insert into public.articles (id, title, excerpt, content, category, author_id, author_name, image_url, featured, status, published_at)
select edition.id, title, excerpt, content, category, editor.id, 'Redacción escolar', image_url, featured, 'published', now()
from edition cross join editor
on conflict (id) do nothing
returning id, title;
