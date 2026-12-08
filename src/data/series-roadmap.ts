import { SeriesBook, SiteSettings } from "@/types";

export const DEFAULT_SETTINGS: SiteSettings = {
  site_title: "La libreta de Baudilio",
  author_name: "Moris Polanco",
  schedule_banner: "Nueva entrega todos los martes a las 8:00 a.m. · Desde el 8 de diciembre",
  whatsapp_number: "",
  whatsapp_group_url: "",
  ga4_id: "",
  store_enabled: true,
  store_title: "Edición completa y catálogo de Editorial Arjé",
  store_description:
    "Explora las obras de Moris Polanco y reserva la edición completa de Baudilio cuando concluya la temporada en el blog.",
  store_url: "https://payhip.com/EditorialArje",
  store_price: "US$4.99",
  promo_enabled: false,
  promo_text: "Estreno de temporada: una entrega nueva cada martes a las 8:00 a.m.",
  tts_voice_profile: "serena_latino",
  tts_rate: 0.96,
  admin_pin: "1962",
};

export const SERIES_ROADMAP: SeriesBook[] = [
  {
    num: 1,
    title: "Baudilio (Novela fundacional)",
    period: "1962–2027",
    setting: "Asunción Mita y Ciudad de Guatemala",
    summary:
      "El origen, la formación en la parada de buses, la casa de los padrinos, el terremoto del 76, la quiebra de la ferretería, los shucos, Aura y el regreso al pueblo.",
    status: "En publicación",
  },
  {
    num: 2,
    title: "El potrero de las piedras",
    period: "2007 · 45 años",
    setting: "Asunción Mita",
    summary:
      "Al comprar el pedregal para su primer hotel, un agrimensor mañoso, un alcalde sonriente y un terrateniente intentan quitarle la tierra. Baudilio responde con su carpeta azul.",
    status: "Próximamente",
  },
  {
    num: 3,
    title: "El huésped del cuarto doce",
    period: "2008 · 46 años",
    setting: "Hotel La Asunción",
    summary:
      "Un contador capitalino llega sin equipaje una noche de lluvia y desaparece dejando un maletín. Al amanecer, dos desconocidos de modales finos llegan a preguntar por él.",
    status: "Próximamente",
  },
  {
    num: 4,
    title: "La cuenta del viernes",
    period: "2009 · 47 años",
    setting: "Asunción Mita y Jutiapa",
    summary:
      "Un distribuidor le congela el crédito justo en semana de planilla mientras doña Vicenta empieza a apagarse. Cinco días contrarreloj para pagar el viernes sin fallarle a nadie.",
    status: "Próximamente",
  },
  {
    num: 5,
    title: "El trámite imposible",
    period: "2011 · 49 años",
    setting: "Ciudad de Guatemala",
    summary:
      "Uno de los «cinco Baudilios» enfrenta una clausura arbitraria. Baudilio vuelve a la república de papel capitalina para desarmar al inspector con su propio reglamento.",
    status: "Próximamente",
  },
  {
    num: 6,
    title: "La frontera de noche",
    period: "2012 · 50 años",
    setting: "Carretera hacia San Cristóbal",
    summary:
      "El sobrino trailero de Anselmo queda atrapado en una red de contrabando involuntario en la frontera. Baudilio negocia en la madrugada usando su reputación en la carretera.",
    status: "Próximamente",
  },
  {
    num: 7,
    title: "El condominio del compadre",
    period: "2013 · 51 años",
    setting: "Asunción Mita",
    summary:
      "En pleno auge de las remesas, el compadre René reaparece con un lujoso proyecto inmobiliario que esconde una estafa de lotes sin agua ni escrituras.",
    status: "Próximamente",
  },
  {
    num: 8,
    title: "El candidato del parque",
    period: "2015 · 53 años",
    setting: "Asunción Mita",
    summary:
      "Un candidato forastero bloquea los permisos del centro comercial. Por primera vez, Baudilio y su hija abogada unen fuerzas para auditarlo delante de todo el pueblo.",
    status: "Próximamente",
  },
  {
    num: 9,
    title: "La acera del aeropuerto",
    period: "2016–2017 · 54–55 años",
    setting: "Asunción Mita y Aeropuerto",
    summary:
      "La defensa final del centro comercial, el relevo del hijo menor en la obra y la despedida del hijo mayor hacia el Norte que cierra el círculo hasta la tarde con Diego en 2027.",
    status: "Próximamente",
  },
];
