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
