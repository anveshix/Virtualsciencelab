/** The DOM hands a dropdown's choice back as text; give the caller the option's own value, so numbers stay numbers. */
export const pickOption = (options, raw) => {
  const hit = options.find((o) => String(o.value) === raw);
  return hit ? hit.value : raw;
};
