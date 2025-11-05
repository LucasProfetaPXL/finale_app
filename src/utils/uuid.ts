// A simple UUID generator for demo purposes
export function v4(): string {
  // Generate a proper UUID v4 that's compatible with Supabase
  const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
  
  // Validate the generated UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(uuid)) {
    console.error('Generated invalid UUID:', uuid);
    // Fallback to crypto.randomUUID if available
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    // Last resort: generate a simple but valid UUID
    return `${Date.now().toString(16)}-${Math.random().toString(16).substr(2, 4)}-4${Math.random().toString(16).substr(2, 3)}-${(Math.random() * 4 + 8).toString(16).substr(0, 1)}${Math.random().toString(16).substr(2, 3)}-${Math.random().toString(16).substr(2, 12)}`;
  }
  
  return uuid;
}