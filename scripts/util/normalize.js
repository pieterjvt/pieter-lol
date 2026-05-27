function normalizeSlashes(path) {
    return path.replaceAll("\\", "/");
}

export { normalizeSlashes };