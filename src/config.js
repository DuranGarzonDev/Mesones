export const school = {
  shortName: 'IER Los Mesones',
  name: 'Institución Educativa Rural Los Mesones',
  location: 'Teorama, Norte de Santander',
  address: 'Vereda Los Mesones, Teorama',
  email: 'cerlosmesones@gmail.com',
  phone: '317 618 4560',
  rector: 'Edwar Antonio Gómez Álvarez',
  webColegiosUrl: '',
};

export const categories = [
  { value: 'institucional', label: 'Institucional' },
  { value: 'academico', label: 'Académico' },
  { value: 'eventos', label: 'Eventos' },
  { value: 'logros', label: 'Logros' },
  { value: 'comunidad', label: 'Comunidad' },
  { value: 'estudiantil', label: 'Estudiantil' },
];

export const newsCategories = categories.filter(({ value }) => value !== 'estudiantil');

export const fallbackNews = [
  {
    id: 'bienvenida',
    title: 'Un espacio para mantener informada a nuestra comunidad',
    excerpt: 'El portal institucional reúne noticias, actividades y servicios de la Institución Educativa Rural Los Mesones.',
    content: 'Bienvenidos al portal institucional. Este espacio fue creado para compartir de forma clara y oportuna los avances, actividades y acontecimientos de nuestra comunidad educativa.',
    category: 'institucional',
    author_name: 'Rectoría',
    published_at: '2026-03-28T12:00:00-05:00',
    image_url: './assets/foto-estudiantes.jpg',
    featured: true,
  },
];
