## TL;DR

Using WSL for unix tools, working on Windows for everything else.

## Setup

![image](/writeups/img/outils-image-mxfdpr8j.png)


# WSL : réseau pour les CTF (NAT ou mirrored)

Par défaut, WSL2 est derrière un NAT : la cible ne peut pas toujours joindre WSL (reverse shell).

## Option 1 : garder le NAT, VPN dans WSL (à essayer en premier)

Pour HackTheBox, TryHackMe, etc. Dans WSL :

```bash
sudo apt update && sudo apt install -y openvpn
sudo openvpn fichier.ovpn
```

Dans un autre terminal WSL, trouver l'IP à mettre dans le reverse shell :

```bash
ip addr show tun0
```

## Option 2 : mode mirrored

WSL partage les interfaces réseau et l'IP de Windows. Demande Windows 11 22H2 ou plus récent.

1. Ouvrir la configuration dans PowerShell (créer le fichier s'il n'existe pas) :

```powershell
notepad "$env:USERPROFILE\.wslconfig"
```

2. Ajouter, puis enregistrer (si `[wsl2]` existe déjà, ajouter seulement la ligne) :

```ini
[wsl2]
networkingMode=mirrored
```

3. Redémarrer WSL (ferme toutes les sessions WSL et Docker Desktop) :

```powershell
wsl --shutdown
```

4. Vérifier, la réponse doit être `mirrored` :

```powershell
wsl wslinfo --networking-mode
```

### Ouvrir un port pour un reverse shell (PowerShell administrateur)

```powershell
New-NetFirewallHyperVRule -Name "CTF-4444" -DisplayName "CTF 4444" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-458A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 4444 -Action Allow
```

Écouter dans WSL (`sudo apt install -y netcat-openbsd` si `nc` manque) :

```bash
nc -lvnp 4444
```

### Fermer le port après le CTF (PowerShell administrateur)

```powershell
Remove-NetFirewallHyperVRule -Name "CTF-4444"
```

### Revenir au NAT

Enlever `networkingMode=mirrored` de `.wslconfig`, puis :

```powershell
wsl --shutdown
```

## À retenir

- Le mode mirrored enlève le NAT entre WSL et Windows, pas celui du routeur.
- WSL n'est pas isolé de Windows (`/mnt/c`) : pour un malware, utiliser une VM.
