"use client";

import { useId, useMemo, useState } from "react";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Input } from "@/components/ui/input";
import { signIn as copy } from "@/content/sign-in";
import { categoryGroups } from "@/lib/categories";
import type { SignUpUserType } from "@/server/content/user-types";

export type CategoryPickerProps = {
  userTypes: readonly SignUpUserType[];
  /** The chosen UserType id as a string ("" until chosen). */
  value: string;
  onChange: (userTypeId: string) => void;
  error?: string;
  disabled?: boolean;
};

/**
 * "I am a…" in two steps: pick a group (Ayurveda, Trade...), then one of its
 * options. A search box above finds an option in any group at once. Exactly
 * one primary category is chosen; nothing is inferred from it (a yoga
 * teacher confirms the designation in Step 2).
 */
export function CategoryPicker({
  userTypes,
  value,
  onChange,
  error,
  disabled,
}: CategoryPickerProps) {
  const searchId = useId();
  const chosen = userTypes.find((type) => String(type.id) === value);
  const [pickedGroup, setPickedGroup] = useState("");
  const [query, setQuery] = useState("");
  // The group follows the chosen option (also when it was found by search).
  const group = pickedGroup || chosen?.group || "";

  const groups = useMemo(
    () =>
      categoryGroups.filter((item) =>
        userTypes.some((type) => type.group === item.key),
      ),
    [userTypes],
  );
  const groupLabel = (key: string) =>
    categoryGroups.find((item) => item.key === key)?.label ?? key;

  const term = query.trim().toLowerCase();
  const matches = term
    ? userTypes.filter((type) =>
        `${type.label} ${groupLabel(type.group)}`.toLowerCase().includes(term),
      )
    : [];
  const groupOptions = userTypes.filter((type) => type.group === group);

  const choose = (userTypeId: string) => {
    const type = userTypes.find((item) => String(item.id) === userTypeId);
    if (type) setPickedGroup(type.group);
    onChange(userTypeId);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-extrabold text-ink">
        {copy.register.userType}
      </span>
      <Input
        id={searchId}
        type="search"
        label={copy.register.userTypeSearch}
        placeholder={copy.register.userTypeSearchPlaceholder}
        autoComplete="off"
        maxLength={60}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        disabled={disabled}
      />
      {term ? (
        matches.length === 0 ? (
          <p role="status" className="text-small text-muted">
            {copy.register.userTypeNoMatch}
          </p>
        ) : (
          <ChoiceChips
            label={copy.register.userTypeSearch}
            hideLabel
            options={matches.map((type) => ({
              value: String(type.id),
              label: type.label,
            }))}
            value={value}
            onValueChange={choose}
            error={error}
            disabled={disabled}
            required
          />
        )
      ) : (
        <>
          <ChoiceChips
            label={copy.register.userTypeGroup}
            options={groups.map((item) => ({
              value: item.key,
              label: item.label,
            }))}
            value={group}
            onValueChange={setPickedGroup}
            error={group ? undefined : error}
            disabled={disabled}
            required
          />
          {group && (
            <ChoiceChips
              label={copy.register.userTypeOptions(groupLabel(group))}
              options={groupOptions.map((type) => ({
                value: String(type.id),
                label: type.label,
              }))}
              value={value}
              onValueChange={choose}
              error={error}
              disabled={disabled}
              required
            />
          )}
        </>
      )}
      {chosen && (
        <p role="status" className="text-small font-semibold text-brand">
          {copy.register.userTypeChosen(chosen.label)}
        </p>
      )}
      {chosen?.requiresVerification && (
        <p className="text-small text-muted">
          {copy.register.professionalNote}
        </p>
      )}
    </div>
  );
}
