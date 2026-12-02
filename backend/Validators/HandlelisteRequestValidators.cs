using FluentValidation;
using Mealmate.Api.DTOs;

namespace Mealmate.Api.Validators;

public class LeggTilOppskriftRequestValidator : AbstractValidator<LeggTilOppskriftRequest>
{
    public LeggTilOppskriftRequestValidator()
    {
        RuleFor(x => x.OppskriftId).NotEmpty();
        RuleFor(x => x.Porsjoner).InclusiveBetween(1, 50);
    }
}

public class LeggTilVareRequestValidator : AbstractValidator<LeggTilVareRequest>
{
    public LeggTilVareRequestValidator()
    {
        RuleFor(x => x.ButikkvareNavn).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Mengde).GreaterThan(0).When(x => x.Mengde is not null);
        RuleFor(x => x)
            .Must(x => (x.Mengde is null) == (x.Enhet is null))
            .WithMessage("Mengde og enhet må enten begge være satt eller begge mangle.");
    }
}

public class HarHjemmeRequestValidator : AbstractValidator<HarHjemmeRequest>
{
    public HarHjemmeRequestValidator()
    {
        RuleFor(x => x.Mengder).NotNull().Must(m => m.Count <= 10).WithMessage("For mange mengder.");
        RuleForEach(x => x.Mengder).ChildRules(m =>
        {
            m.RuleFor(x => x.Mengde).GreaterThan(0).When(x => x.Mengde is not null);
            m.RuleFor(x => x)
                .Must(x => (x.Mengde is null) == (x.Enhet is null))
                .WithMessage("Mengde og enhet må enten begge være satt eller begge mangle.");
        });
    }
}

public class FjernHandledeRequestValidator : AbstractValidator<FjernHandledeRequest>
{
    public FjernHandledeRequestValidator()
    {
        RuleFor(x => x.HjemmeIder).NotNull();
    }
}

public class KryssAvRequestValidator : AbstractValidator<KryssAvRequest>
{
    public KryssAvRequestValidator()
    {
        RuleFor(x => x.KjøptMengde).MaximumLength(100);
    }
}
