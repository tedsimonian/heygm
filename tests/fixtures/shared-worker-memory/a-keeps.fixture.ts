import { runFile } from "./record";

runFile("a-keeps", Number(process.env.HEYGM_SHARED_WORKER_KEEP));
