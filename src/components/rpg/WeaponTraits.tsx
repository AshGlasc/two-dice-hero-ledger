import {
  fitsKind,
  toggleTrait,
  WEAPON_EXTRAS,
  WEAPON_KINDS,
  weaponKind,
  type WeaponTrait,
} from "@/lib/weapon-traits";

/** Etiquetas com o tipo e as características da arma. */
export function WeaponTraitTags({ traits }: { traits: WeaponTrait[] }) {
  const kind = weaponKind(traits);
  const extras = WEAPON_EXTRAS.filter((t) => traits.includes(t.key));
  return (
    <ul className="flex flex-wrap gap-1 text-xs">
      <li className="rounded border border-border px-1.5 py-0.5 text-muted-foreground">
        {kind === "distancia" ? "À distância" : WEAPON_KINDS.find((k) => k.key === kind)?.label}
      </li>
      {extras.map((t) => (
        <li
          key={t.key}
          title={t.text}
          className="rounded border border-primary/40 px-1.5 py-0.5 text-primary"
        >
          {t.label}
        </li>
      ))}
    </ul>
  );
}

/** O mestre escolhe o tipo e as características da arma. */
export function WeaponTraitPicker({
  traits,
  onChange,
}: {
  traits: WeaponTrait[];
  onChange: (traits: WeaponTrait[]) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="label-caps text-muted-foreground">Tipo de arma</span>
        <select
          className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
          value={weaponKind(traits)}
          onChange={(event) => onChange(toggleTrait(traits, event.target.value as WeaponTrait))}
        >
          {WEAPON_KINDS.map((k) => (
            <option key={k.key} value={k.key}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
        {WEAPON_EXTRAS.filter((t) => traits.includes(t.key) || fitsKind(traits, t.key)).map((t) => (
          <label key={t.key} className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={traits.includes(t.key)}
              onChange={() => onChange(toggleTrait(traits, t.key))}
            />
            <span>
              {t.label} <span className="text-xs text-muted-foreground">({t.text})</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
