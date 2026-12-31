import type { Weather } from "@/lib/scene-effects";

/** Chuva e neblina por cima do chão e por baixo dos rostos. Só desenho: não segura toque. */
export function SceneWeather({ weather }: { weather: Weather }) {
  if (weather === "limpo") return null;
  return (
    <div
      aria-hidden="true"
      data-testid="scene-weather"
      className={`scene-weather scene-weather-${weather}`}
    >
      {weather === "neblina" ? (
        <>
          <div className="mist" />
          <div className="mist mist-back" />
        </>
      ) : (
        <>
          <div className="rain" />
          <div className="rain rain-near" />
          {weather === "tempestade" && <div className="lightning" />}
        </>
      )}
    </div>
  );
}
