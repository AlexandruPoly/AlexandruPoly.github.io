## Reverse Engineering **CHEATSHEET**

Parcours nominal pour un challenge de reverse engineering

## Etapes

1. `Les flags peuvent être visibles dans les dumps de la mémoire des processus :  
réflexe sur un .exe, passer sur tria.ge et strings sur le dump pour fouiller un flag.
`
2. `Dans les éxecutables qu'il faut reverse engineer pour trouver l'input (flag) qui mène au WIN output, on peut utiliser Angr/Z3`

## Outils

### file

```text
Voir le type de fichier, taille, metadata utiles
```

### strings

```text
Lire le binaire en strings, permet d'observer des labels interprétables ou des flags en clair
```

### IDA

```text
Pour décompiler, obtenir le control graph et essayer de comprendre ce que fait le code directement
```
    
### tria.ge

```text
Outil SandBox pour suivre l'éxecution d'un fichier, voir ses appels, son networking,
mais dans ce cas ce qui nous intéresse c'est le memory dump qui pourrait contenir le `FLAG{...}`
```
    
### Angr 
    
```text
Utilise z3 pour résoudre le système d'équation qui amène au output désiré en testant les branchements\
limite: path explosion
```

### PwnTools

### Z3

### Frida

```text
/stub des fonctions pour en changer le comportement...
```

### Sogen

```text
/emulateur 
```

### Unicorn

```text
/emulateur
```
