// Koffi for Wine alone (`trial.sh --wine`): Wine reads past a call's own
// arguments, where koffi's call stack ends, so each call gets spare ones.
// Windows reads only the arguments a call names.
const koffi = require("koffi-real");

const SPARE = Array(12).fill(0);
const names = SPARE.map((_, at) => `intptr_t spare${at}`).join(", ");

function load(library) {
  const real = koffi.load(library);
  return {
    func: (signature) => {
      const none = /\(\)\s*$/.test(signature);
      const call = real.func(signature.replace(/\)\s*$/, `${none ? "" : ", "}${names})`));
      const spared = (...given) => call(...given, ...SPARE);
      spared.async = (...given) => {
        const done = given.pop();
        call.async(...given, ...SPARE, done);
      };
      return spared;
    },
  };
}

module.exports = { ...koffi, load };
module.exports.default = module.exports;
