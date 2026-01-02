'use server'

export async function fetchData() {
    let totalData = [];
    try {
        totalData = await getData()
        return totalData;
    } catch (e) {
        return e;
    }
}

async function getData() {
    let page = 1;
    let moreData = true;
    const totalData = [];
    while (moreData) {
        const data = await fetchApi(page);

        if (!data || !data.pagination) {
            console.error("No data found or invalid structure, stopping.");
            break;
        }

        // Add the current page's items to the list
        if (Array.isArray(data.data)) {
            totalData.push(...data.data);
        }

        // Check if there is another page to fetch
        if (data.pagination.hasNext === true) {
            page++;
        } else {
            moreData = false;
        }
    }
    return totalData;
}

async function fetchApi(page: number) {
    const settings = {
        method: 'GET',
        headers: {
            'x-api-key': process.env.API_KEY
        }
    };
    console.log("Page: " + page);
    const fetchResponse = await fetch(`https://assessment.ksensetech.com/api/patients?page=${page}&limit=10`, settings);
    // console.log('fetch response', fetchResponse.json());
    if (fetchResponse.status === 200) {
        console.log('Fetch successful');
        return fetchResponse.json();
    }
    if (fetchResponse.status === 404) {
        console.log('Resource not found');
        return null;
    }
    // if (fetchResponse.status === 500 || fetchResponse.status === 503 || fetchResponse.status === 429) {
    if (fetchResponse.status !== 200) {
        console.log('Something went wrong, trying again after 5 seconds...');
        await timeout(5000);
        await fetchApi(page)
    }
}

function timeout(delay: number) {
    return new Promise(res => setTimeout(res, delay));
}

export async function submit(results){
    console.log("Submitting Results:");
    const settings = {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': process.env.API_KEY
        },
        body: JSON.stringify(
            results
        )
    };
    await fetch(`https://assessment.ksensetech.com/api/submit-assessment`, settings)
        .then(response => response.json())
        .then(data => {
            console.log('Assessment Results:', JSON.stringify(data, null, 2));
        });
}
