export class BaseActorAdapter {
  buildInput(_companies, _profileSnapshot) {
    throw new Error("buildInput() must be implemented");
  }

  validateInput(_input) {
    throw new Error("validateInput() must be implemented");
  }

  normalizeOutput(_rawRecord) {
    throw new Error("normalizeOutput() must be implemented");
  }
}
