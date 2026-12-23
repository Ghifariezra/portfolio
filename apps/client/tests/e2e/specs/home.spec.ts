import { expect, test } from "@e2e/fixtures";
import {
    EMPTY_CONTRIBUTIONS,
    isCertificationsList,
    isContributions,
    isSkillsList,
    mockResponse,
    SAMPLE_CERTIFICATIONS_RESPONSE,
    SAMPLE_SKILLS_RESPONSE,
} from "@e2e/helpers/api-mocks";
import { HomePage } from "@e2e/pages/home.page";
import type { Page } from "@playwright/test";

const CONTRIBUTIONS_RESPONSE = {
    total: 4,
    issues: [1, 2, 3, 4].map((number) => ({
        number,
        title: `Resolved issue ${number}`,
        url: `https://github.com/example/repo/issues/${number}`,
        closedAt: `2026-01-0${number}T00:00:00.000Z`,
        author: null,
        labels: [],
        repo: {
            name: "example/repo",
            url: "https://github.com/example/repo",
            about: null,
            stars: 42,
            language: "TypeScript",
        },
        pullRequests: [],
    })),
};

async function homePageWithContributions(page: Page) {
    await mockResponse(page, isContributions, 200, CONTRIBUTIONS_RESPONSE);
    const homePage = new HomePage(page);
    await homePage.goto();
    return homePage;
}

async function homePageWithCertifications(page: Page) {
    await mockResponse(page, isCertificationsList, 200, SAMPLE_CERTIFICATIONS_RESPONSE);
    const homePage = new HomePage(page);
    await homePage.goto();
    return homePage;
}

async function homePageWithSkills(page: Page) {
    await mockResponse(page, isSkillsList, 200, SAMPLE_SKILLS_RESPONSE);
    const homePage = new HomePage(page);
    await homePage.goto();
    return homePage;
}

test.describe("Home page", () => {
    test.describe("Hero", () => {
        test("should render intro text", async ({ homePage }) => {
            const { heading, location, jobTitle, summary } = homePage.locators;

            for (const el of [heading, location, jobTitle, summary]) {
                await expect(el).toBeVisible();
                await expect(el).not.toBeEmpty();
            }
        });

        test("should navigate to projects page from 'View projects'", async ({ homePage }) => {
            await homePage.locators.viewProjectsLink.click();

            await expect(homePage.page).toHaveURL(/\/projects$/);
        });

        test("should navigate to about page from 'About me'", async ({ homePage }) => {
            await homePage.locators.aboutLink.click();

            await expect(homePage.page).toHaveURL(/\/about$/);
        });

        test("should render social links with valid URLs", async ({ homePage }) => {
            const { githubLink, linkedinLink, websiteLink } = homePage.locators;

            for (const link of [githubLink, linkedinLink, websiteLink]) {
                await expect(link).toHaveAttribute("href", /^https?:\/\//);
            }
        });
    });

    test.describe("Featured projects", () => {
        test("should display at least 1 project", async ({ homePage }) => {
            const { projectCards } = homePage.locators;

            await expect(projectCards).not.toHaveCount(0);
            await expect(projectCards.first()).toBeVisible();
        });

        test("should navigate to projects page from 'All projects'", async ({ homePage }) => {
            await homePage.locators.allProjectsLink.click();

            await expect(homePage.page).toHaveURL(/\/projects$/);
        });
    });

    test.describe("Currently", () => {
        test("should display current role", async ({ homePage }) => {
            const { currentRoleCard, currentRolePosition, currentRoleCompany } = homePage.locators;

            await expect(currentRoleCard).toBeVisible();
            await expect(currentRolePosition).not.toBeEmpty();
            await expect(currentRoleCompany).not.toBeEmpty();
        });

        test("should navigate to experience section from 'Full background'", async ({ homePage }) => {
            await homePage.locators.fullBackgroundLink.click();

            await expect(homePage.page).toHaveURL(/\/about#experience$/);
        });
    });

    test.describe("Skills", () => {
        test("should display at least 1 skill group with a title", async ({ page }) => {
            const homePage = await homePageWithSkills(page);
            const { skillCards, skillCardTitles } = homePage.locators;

            await expect(skillCards).not.toHaveCount(0);
            await expect(skillCards.first()).toBeVisible();
            await expect(skillCardTitles.first()).not.toBeEmpty();
        });

        test("should navigate to skills section from 'All skills'", async ({ page }) => {
            const homePage = await homePageWithSkills(page);
            await homePage.locators.allSkillsLink.click();

            await expect(homePage.page).toHaveURL(/\/about#skills$/);
        });
    });

    test.describe("Open source", () => {
        test("should display latest contributions with stats", async ({ page }) => {
            const homePage = await homePageWithContributions(page);
            const { contributionItems, contributionTitles, contributionStatValues } = homePage.locators;

            await expect(contributionItems).not.toHaveCount(0);
            await expect(contributionItems.first()).toBeVisible();
            await expect(contributionTitles.first()).not.toBeEmpty();
            await expect(contributionStatValues).toHaveCount(3);
        });

        test("should show at most 3 contributions", async ({ page }) => {
            const homePage = await homePageWithContributions(page);
            const { contributionItems } = homePage.locators;

            await expect(contributionItems.first()).toBeVisible();
            expect(await contributionItems.count()).toBeLessThanOrEqual(3);
        });

        test("should open contribution links safely in a new tab", async ({ page }) => {
            const homePage = await homePageWithContributions(page);
            const { contributionItems } = homePage.locators;

            await expect(contributionItems.first()).toBeVisible();

            for (const link of await contributionItems.getByRole("link").all()) {
                await expect(link).toHaveAttribute("href", /^https?:\/\//);
                await expect(link).toHaveAttribute("target", "_blank");
                await expect(link).toHaveAttribute("rel", /noreferrer/);
            }
        });

        test("should navigate to contributions page from 'All contributions'", async ({ page }) => {
            const homePage = await homePageWithContributions(page);
            await homePage.locators.allContributionsLink.click();

            await expect(homePage.page).toHaveURL(/\/contribute$/);
        });

        test("should hide the section when there are no contributions", async ({ page }) => {
            const homePage = new HomePage(page);

            await mockResponse(page, isContributions, 200, EMPTY_CONTRIBUTIONS);
            await homePage.goto();

            await expect(homePage.locators.heading).toBeVisible();
            await expect(homePage.locators.contributions).toHaveCount(0);
        });

        test("should not break the page when contributions fail (500)", async ({ page }) => {
            const homePage = new HomePage(page);

            await mockResponse(page, isContributions, 500, { error: { message: "Internal error" } });
            await homePage.goto();

            await expect(homePage.locators.contributionsErrorMessage).toBeVisible({ timeout: 15_000 });
            // Section lain tetap tampil walau contributions gagal
            await expect(homePage.locators.heading).toBeVisible();
        });
    });

    test.describe("Certifications", () => {
        test("should display at least 1 certification", async ({ page }) => {
            const homePage = await homePageWithCertifications(page);
            const { certificationItems, certificationTitles } = homePage.locators;

            await expect(certificationItems).not.toHaveCount(0);
            await expect(certificationItems.first()).toBeVisible();
            await expect(certificationTitles.first()).not.toBeEmpty();
        });

        test("should navigate to certifications section from 'All certifications'", async ({ page }) => {
            const homePage = await homePageWithCertifications(page);
            await homePage.locators.allCertificationsLink.click();

            await expect(homePage.page).toHaveURL(/\/about#certifications$/);
        });
    });

    test.describe("Contact", () => {
        test("should render heading and external links", async ({ homePage }) => {
            const { contactHeading, contactLinkedinLink, contactGithubLink } = homePage.locators;

            await expect(contactHeading).toBeVisible();

            for (const link of [contactLinkedinLink, contactGithubLink]) {
                await expect(link).toBeVisible();
                await expect(link).toHaveAttribute("href", /^https?:\/\//);
                await expect(link).toHaveAttribute("target", "_blank");
                await expect(link).toHaveAttribute("rel", /noreferrer/);
            }
        });
    });
});
