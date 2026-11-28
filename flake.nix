{
  inputs.nixpkgs.url = "github:nixos/nixpkgs/nixos-26.05";

  outputs =
    { nixpkgs, ... }:
    {
      checks = nixpkgs.lib.genAttrs [
        "x86_64-linux"
        "aarch64-darwin"
      ] (system: import ./__tests__/checks.nix { pkgs = nixpkgs.legacyPackages.${system}; });
    };
}
