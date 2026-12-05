using Mealmate.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser>(options)
{
    public DbSet<Oppskrift> Oppskrifter => Set<Oppskrift>();
    public DbSet<OppskriftBilde> OppskriftBilder => Set<OppskriftBilde>();
    public DbSet<Ingrediens> Ingredienser => Set<Ingrediens>();
    public DbSet<Kategori> Kategorier => Set<Kategori>();
    public DbSet<Ukesmeny> Ukesmenyer => Set<Ukesmeny>();
    public DbSet<Måltid> Måltider => Set<Måltid>();
    public DbSet<Butikkvare> Butikkvarer => Set<Butikkvare>();
    public DbSet<Vare> Varer => Set<Vare>();
    public DbSet<Kilde> Kilder => Set<Kilde>();
    public DbSet<HjemmeMengde> HjemmeMengder => Set<HjemmeMengde>();
    public DbSet<Lagervare> Lagervarer => Set<Lagervare>();
    public DbSet<AvdelingPosisjon> AvdelingPosisjoner => Set<AvdelingPosisjon>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Join table KategoriMåltid(KategorierId, MåltiderId); deleting either side only removes the link
        builder.Entity<Måltid>()
            .HasMany(m => m.Kategorier)
            .WithMany(k => k.Måltider);

        builder.Entity<Kategori>(k => k.Property(x => x.Farge).HasConversion<string>().HasMaxLength(20));

        // Butikkvare names are unique ignoring case — enforced by a lower("Navn") index created in the
        // migration (EF can't express expression indexes), and by the controllers comparing lowercase.
        builder.Entity<Butikkvare>(b =>
        {
            b.Property(x => x.Navn).HasMaxLength(100);
            b.Property(x => x.Avdeling).HasConversion<string>().HasMaxLength(30);
        });

        builder.Entity<Ingrediens>(i =>
        {
            i.Property(x => x.Enhet).HasConversion<string>().HasMaxLength(10);
            i.Property(x => x.Merknad).HasMaxLength(200);
            // A butikkvare that is used in an oppskrift can't be deleted (merge it instead)
            i.HasOne(x => x.Butikkvare).WithMany(b => b.Ingredienser).OnDelete(DeleteBehavior.Restrict);
        });

        // ── Handleliste ──
        builder.Entity<Vare>(v =>
        {
            v.HasIndex(x => x.ButikkvareId).IsUnique();
            v.Property(x => x.KjøptMengde).HasMaxLength(100);
            // Deleting a butikkvare takes its vare off the list
            v.HasOne(x => x.Butikkvare).WithMany().OnDelete(DeleteBehavior.Cascade);
            v.HasOne(x => x.AvkryssetAv).WithMany().OnDelete(DeleteBehavior.SetNull);
        });

        builder.Entity<Kilde>(k =>
        {
            k.Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
            k.Property(x => x.Enhet).HasConversion<string>().HasMaxLength(10);
            k.HasOne(x => x.Vare).WithMany(v => v.Kilder).OnDelete(DeleteBehavior.Cascade);
            k.HasOne(x => x.Måltid).WithMany().OnDelete(DeleteBehavior.Cascade);
            k.HasOne(x => x.Oppskrift).WithMany().OnDelete(DeleteBehavior.SetNull);
            k.HasOne(x => x.LagtTilAv).WithMany().OnDelete(DeleteBehavior.SetNull);
        });

        builder.Entity<HjemmeMengde>(h =>
        {
            h.Property(x => x.Enhet).HasConversion<string>().HasMaxLength(10);
            h.HasOne(x => x.Vare).WithMany(v => v.HarHjemme).OnDelete(DeleteBehavior.Cascade);
        });

        // ── Matlager ──
        builder.Entity<Lagervare>(l =>
        {
            l.Property(x => x.Oppbevaring).HasConversion<string>().HasMaxLength(20);
            l.Property(x => x.Enhet).HasConversion<string>().HasMaxLength(10);
            // A butikkvare that's in the matlager can't be deleted (merge it instead), so nothing at home disappears silently
            l.HasOne(x => x.Butikkvare).WithMany().OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<AvdelingPosisjon>(a =>
        {
            a.HasKey(x => x.Avdeling);
            a.Property(x => x.Avdeling).HasConversion<string>().HasMaxLength(30);
        });

        // Stored by name (text[]), so the list reads well in the database and survives reordering the enum
        builder.Entity<Oppskrift>().Property(o => o.Stykk).HasMaxLength(30);

        builder.Entity<Oppskrift>()
            .PrimitiveCollection(o => o.Måltidstyper)
            .ElementType()
            .HasConversion<string>();

        builder.Entity<OppskriftBilde>(b =>
        {
            b.HasOne(x => x.Oppskrift).WithMany(o => o.Bilder).OnDelete(DeleteBehavior.Cascade);
            b.Property(x => x.Innholdstype).HasMaxLength(30);
        });

        // One måltid per dag + måltidstype in an ukesmeny
        builder.Entity<Måltid>()
            .HasIndex(m => new { m.UkesmenyId, m.Dag, m.Måltidstype })
            .IsUnique();

        builder.Entity<Måltid>()
            .Property(m => m.Notat)
            .HasMaxLength(200);

        // Join table with readable column names: MåltidOppskrift(MåltidId, OppskriftId, Antall).
        // Deleting an oppskrift only removes it from måltider; the måltid itself stays.
        builder.Entity<Måltid>()
            .HasMany(m => m.Oppskrifter)
            .WithMany()
            .UsingEntity<MåltidOppskrift>(
                r => r.HasOne<Oppskrift>().WithMany().HasForeignKey(x => x.OppskriftId),
                l => l.HasOne<Måltid>().WithMany(m => m.MåltidOppskrifter).HasForeignKey(x => x.MåltidId),
                j => j.ToTable("MåltidOppskrift"));
    }
}
