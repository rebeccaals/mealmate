using FluentValidation;
using Mealmate.Api.DTOs;

namespace Mealmate.Api.Validators;

public class FjernMåltiderRequestValidator : AbstractValidator<FjernMåltiderRequest>
{
    public FjernMåltiderRequestValidator()
    {
        // A week has at most 7 × 5 måltider
        RuleFor(x => x.MåltidIder).NotEmpty().Must(l => l.Count <= 35).WithMessage("For mange måltider på én gang.");
    }
}
