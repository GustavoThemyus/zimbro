package app.zimbro.nutrition;

/** Pure maths for the daily target. Kept free of Spring so it is easy to test. */
public final class NutritionCalc {
    private NutritionCalc() {}

    public record Target(int bmr, int tdee, int kcal, int proteinG, int carbsG, int fatG) {}

    public static double factor(String activity) {
        return switch (activity) {
            case "SEDENTARY" -> 1.2; case "LIGHT" -> 1.375; case "MODERATE" -> 1.55; case "ACTIVE" -> 1.725; case "VERY_ACTIVE" -> 1.9;
            default -> throw new IllegalArgumentException(activity);
        };
    }

    /**
     * Mifflin-St Jeor: 10·kg + 6.25·cm − 5·age + 5 (male) or −161 (female); times the activity factor;
     * −500 kcal to lose, +300 to gain; never below 1200 (F) or 1500 (M).
     * Protein 2.0 g/kg when losing, 1.8 otherwise; fat 25% of the kcal; carbs take the rest.
     */
    public static Target target(String sex, int age, int heightCm, double weightKg, String activity, String goal) {
        boolean male = "M".equals(sex);
        double bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (male ? 5 : -161);
        double tdee = bmr * factor(activity);
        int adjust = switch (goal) { case "LOSE" -> -500; case "GAIN" -> 300; default -> 0; };
        int kcal = (int) Math.round(Math.max(tdee + adjust, male ? 1500 : 1200));
        int protein = (int) Math.round(weightKg * ("LOSE".equals(goal) ? 2.0 : 1.8));
        int fat = (int) Math.round(kcal * 0.25 / 9);
        int carbs = Math.max(0, (int) Math.round((kcal - protein * 4 - fat * 9) / 4.0));
        return new Target((int) Math.round(bmr), (int) Math.round(tdee), kcal, protein, carbs, fat);
    }
}
