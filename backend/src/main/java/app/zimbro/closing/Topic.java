package app.zimbro.closing;

import app.zimbro.gamification.Module;

public enum Topic {
    ROUTINE(Module.ROUTINE), FINANCE(Module.FINANCE), TRAINING(Module.TRAINING), BJJ(Module.TRAINING);

    private final Module module;
    Topic(Module module) { this.module = module; }
    public Module module() { return module; }
}
