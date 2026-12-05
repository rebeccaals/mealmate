using FluentValidation;
using Mealmate.Api.DTOs;

namespace Mealmate.Api.Validators;

public class LeggInnLagervareRequestValidator : AbstractValidator<LeggInnLagervareRequest>
{
    public LeggInnLagervareRequestValidator()
    {
        RuleFor(x => x.ButikkvareNavn).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Oppbevaring).IsInEnum();
        RuleFor(x => x.Mengde).GreaterThan(0).When(x => x.Mengde is not null);
        RuleFor(x => x)
            .Must(x => (x.Mengde is null) == (x.Enhet is null))
            .WithMessage("Mengde og enhet må enten begge være satt eller begge mangle.");
    }
}

public class LeggInnFraHandlelistenRequestValidator : AbstractValidator<LeggInnFraHandlelistenRequest>
{
    public LeggInnFraHandlelistenRequestValidator()
    {
        RuleFor(x => x.Lagervarer).NotNull().Must(l => l.Count <= 200).WithMessage("For mange varer på én gang.");
        RuleForEach(x => x.Lagervarer).ChildRules(l =>
        {
            l.RuleFor(x => x.ButikkvareId).NotEmpty();
            l.RuleFor(x => x.Oppbevaring).IsInEnum();
            l.RuleFor(x => x.Mengde).GreaterThan(0).When(x => x.Mengde is not null);
            l.RuleFor(x => x)
                .Must(x => (x.Mengde is null) == (x.Enhet is null))
                .WithMessage("Mengde og enhet må enten begge være satt eller begge mangle.");
        });
    }
}

public class BrukLagervarerRequestValidator : AbstractValidator<BrukLagervarerRequest>
{
    public BrukLagervarerRequestValidator()
    {
        RuleFor(x => x.BruktOpp).NotNull().Must(l => l.Count <= 200).WithMessage("For mange varer på én gang.");
        RuleFor(x => x.Igjen).NotNull().Must(l => l.Count <= 200).WithMessage("For mange varer på én gang.");
        RuleForEach(x => x.Igjen).ChildRules(l => l.RuleFor(x => x.Mengde).GreaterThan(0));
        RuleFor(x => x)
            .Must(x => x.BruktOpp is null || x.Igjen is null || !x.Igjen.Any(i => x.BruktOpp.Contains(i.Id)))
            .WithMessage("En lagervare kan ikke både være brukt opp og ligge igjen.");
    }
}

public class EndreLagervareRequestValidator : AbstractValidator<EndreLagervareRequest>
{
    public EndreLagervareRequestValidator()
    {
        RuleFor(x => x.Oppbevaring).IsInEnum();
        RuleFor(x => x.Mengde).GreaterThan(0).When(x => x.Mengde is not null);
        RuleFor(x => x)
            .Must(x => (x.Mengde is null) == (x.Enhet is null))
            .WithMessage("Mengde og enhet må enten begge være satt eller begge mangle.");
    }
}
