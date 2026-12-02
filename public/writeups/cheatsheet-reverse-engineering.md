## TL;DR

Cheatsheet de Reverse Engineering

## Reverse Engineering methods

Parcours nominal pour un challenge de reverse engineering

## Recon

1. Les flags peuvent être visibles dans les dumps de la mémoire des processus :  
réflexe sur un .exe, passer sur tria.ge et strings sur le dump pour fouiller un flag.

2. Dans les éxecutables qu'il faut reverse engineer pour trouver l'input (flag) qui mène au WIN output, on peut utiliser Angr/Z3

## Outils

file
strings

### IDA
    
### tria.ge
    
### Angr 
    
    utilise z3 pour résoudre le système d'équation qui amène au output désiré en testant les branchements
    limite: path explosion

### PwnTools

### Z3

### Frida
    /stub des fonctions pour en changer le comportement...

### Sogen
    /emulateur 

### Unicorn
    /emulateur


