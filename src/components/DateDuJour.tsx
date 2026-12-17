// src/components/DateDuJour.tsx
export default function DateDuJour() {
  const dateFormatee = new Intl.DateTimeFormat("fr-MA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  }).format(new Date());

  // Met la première lettre en majuscule : jeudi -> Jeudi
  const dateAvecMajuscule = dateFormatee.charAt(0).toUpperCase() + dateFormatee.slice(1);

  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 flex items-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-2xl">
        📅
      </div>
      <div>
        <p className="text-lg font-semibold text-slate-800 capitalize">
          {dateAvecMajuscule}
        </p>
        <p className="text-sm text-slate-500">
          C'est aujourd'hui ! Bonne journée d'école ☀️
        </p>
      </div>
    </div>
  );
}
