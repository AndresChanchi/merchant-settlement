using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "demo", worker = (
    modules = [(name = "main", esModule = embed "oyster.js")],
    compatibilityDate = "2023-03-07"
  ))],
  sockets = [(name = "http", address = "127.0.0.1:18789", http = (), service = "demo")]
);
