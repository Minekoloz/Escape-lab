async function fetchGameData() {
  const response = await fetch('puzzles.json');
  if (!response.ok) throw new Error(`HTTP შეცდომა: ${response.status}`);
  return { data: await response.json(), fromServer: true };
}
