Adds the optional `protocol` field, `http` or `grpc`, to the reporting connection's view (`gm:settings:usage-connection:get`) and to its save (`gm:settings:usage-connection:save`): the connection sends over OTLP/gRPC as well as OTLP/HTTP.
The view leaves `protocol` out over OTLP/HTTP, as an older home always does, and a newer window shows that as OTLP/HTTP.
An older home ignores it on a save and keeps sending over OTLP/HTTP.
An older window leaves it out of a save, which keeps the protocol already saved at the same address and takes OTLP/HTTP at a new one.
