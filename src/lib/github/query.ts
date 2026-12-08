export const CALENDAR_QUERY = /* GraphQL */ `
  query Calendar($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionYears
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
            }
          }
        }
      }
    }
  }
`;

export const PROFILE_QUERY = /* GraphQL */ `
  query Profile($login: String!) {
    user(login: $login) {
      login
      name
      avatarUrl
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
        nodes {
          primaryLanguage {
            name
            color
          }
        }
      }
    }
  }
`;
