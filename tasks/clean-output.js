import { deleteSync } from "del";

deleteSync("_site/*", { dot: true });