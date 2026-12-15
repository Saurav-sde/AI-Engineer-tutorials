> Explore Qdrant's agent skills catalog at https://skills.qdrant.tech/
> Search the documentation at https://search.qdrant.tech/md/documentation?q=your+query+here
> Use this file for an index of the main pages: https://qdrant.tech/llms.txt
> Content inside `<only-applies-to>` tags applies only to the named products, or only as of the named version, and never to products it says it does not apply to. All other content applies to every Qdrant product. If you know which product the user is on, ignore tagged content for other products.


# Quick Start With Qdrant Cloud

<p align="center"><iframe width="560" height="315" src="https://www.youtube.com/embed/xvWIssi_cjQ?si=CLhFrUDpQlNog9mz&rel=0" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></p>

Learn how to set up a dedicated cluster on Qdrant Managed Cloud and perform your first semantic search in just a few minutes. We'll use a sample dataset of menu items embedded with the `sentence-transformers/all-MiniLM-L6-v2` model via [Cloud Inference](https://qdrant.tech/documentation/inference/index.md). This model is available on every Qdrant Cloud cluster, including free-tier clusters. For a list of the available models, refer to the Inference tab of the Cluster Detail page in the Qdrant Cloud Console.

## 0. Get Started With a Coding Agent

We recommend copying the following into your agent to get started quickly and directly:


> Prompt: Start building on Qdrant


If you use the prompt, your agent creates the cluster, installs the client, and connects to Qdrant Cloud for you, so you can skip to [Step 4](#4-create-our-collection).

## 1. Create a Dedicated Cluster on Managed Cloud

You have two options to create a cluster:

- With a user interface, in the Cloud Console
- In a terminal, with the [Qdrant Cloud command-line interface (CLI)](https://qdrant.tech/documentation/cloud-automation/cloud-cli/index.md), `qcloud`

After creating a cluster, store a Database API key and the cluster URL. You will need them next.

### Create a Cluster With the Cloud Console

1. Sign up for a [Cloud account](https://cloud.qdrant.io/signup). You can register with your email, Google, or GitHub credentials.
1. In the [Cloud Console](https://cloud.qdrant.io/), under **Create a Free Cluster**, enter a cluster name and select your preferred cloud provider and region. Click **Create Free Cluster**.
1. Copy your **API key** when prompted. You will need it to connect. Store it somewhere safe as it won't be displayed again.
1. You will need the cluster URL later. Open your cluster in the Cloud Console and copy the cluster endpoint from the Cluster Detail page. Refer to [Endpoints and Ports](https://qdrant.tech/documentation/cloud/cluster-access/index.md#endpoints-and-ports).

For detailed cluster setup instructions, see the [Cloud documentation](https://qdrant.tech/documentation/deploy-intro/index.md).

### Create a Cluster With the Qdrant Cloud CLI

Before you start, [install `qcloud`](https://qdrant.tech/documentation/cloud-automation/cloud-cli/index.md#installation).

1. Log in. A browser window opens, where you can sign in or sign up for a Cloud account. On the consent page, choose the account to use and allow manage access.

   ```sh
   qcloud auth login
   ```

1. Create a free cluster in the AWS `eu-central-1` region. The `free2` package is the free tier, and the `--wait` flag returns when the cluster is healthy.

   ```sh
   qcloud cluster create \
     --cloud-provider aws --cloud-region eu-central-1 \
     --package free2 --name my-cluster --wait
   ```

1. Create the Database API key for the new cluster, using its cluster ID. The key is shown only once, so store it somewhere safe. The `--wait` flag returns when the key is active.

   ```sh
   qcloud cluster key create <CLUSTER_ID> --name my-key --wait
   ```

1. You will need the cluster URL later. Retrieve it by running the following command and copying the `Endpoint`.

   ```sh
   qcloud cluster describe <CLUSTER_ID>
   ```

## 2. Install the Qdrant Client

Once you have a cluster, the fastest way to get started is to use our official SDKs which provide a convenient interface for working with Qdrant in your preferred programming language.

```typescript
npm install @qdrant/js-client-rest
```



## 3. Connect to Qdrant Cloud

Import the qdrant client and create a connection to your Qdrant Cloud cluster using your cluster URL and API key.

```typescript
import { QdrantClient } from "@qdrant/js-client-rest";

const client = new QdrantClient({
    url: "https://xyz-example.qdrant.io:6333",
    apiKey: "<your-api-key>",
});
```



## 4. Create Our Collection

We will use some sample menu items to demonstrate how to create a collection and add data to it. Each menu item has a name, description, price, and category. First, we need to create a collection in Qdrant to store our menu items.

```typescript
import { QdrantClient } from "@qdrant/js-client-rest";

await client.createCollection("items", {
    vectors: { size: 384, distance: "Cosine" },
});
```



## 5. Populate the Collection

Next, we will populate the collection with menu items. Each item will be represented as a point in the collection with its associated metadata. Instead of generating embeddings locally, we pass a `Document` object with the text and model name, and Qdrant Cloud Inference handles the embedding automatically.

```typescript
import { QdrantClient } from "@qdrant/js-client-rest";

const menuItems = [
    ["Pad Thai with Tofu", "Stir-fried rice noodles with tofu bean sprouts scallions and crushed peanuts in traditional tamarind sauce", "$13.95", "Noodles"],
    ["Grilled Salmon Fillet", "Wild-caught Atlantic salmon grilled with lemon butter and fresh herbs served with seasonal vegetables", "$24.50", "Seafood Entrees"],
    ["Mushroom Risotto", "Creamy arborio rice with mixed mushrooms parmesan truffle oil and fresh thyme", "$16.75", "Vegetarian"],
    ["Bibimbap Bowl", "Korean rice bowl with seasoned vegetables fried egg gochujang sauce and choice of protein", "$14.50", "Korean Bowls"],
    ["Falafel Wrap", "Crispy chickpea fritters with hummus tahini cucumber tomato and pickled vegetables in warm pita", "$11.25", "Mediterranean"],
    ["Shrimp Tacos", "Three soft tacos with grilled shrimp cabbage slaw chipotle aioli and fresh lime", "$13.00", "Tacos"],
    ["Vegetable Curry", "Mixed vegetables in aromatic coconut curry sauce with jasmine rice and naan bread", "$12.95", "Indian Curries"],
    ["Tuna Poke Bowl", "Fresh ahi tuna with avocado edamame cucumber seaweed salad over sushi rice with spicy mayo", "$16.50", "Poke Bowls"],
    ["Margherita Pizza", "Fresh mozzarella san marzano tomatoes basil and extra virgin olive oil on wood-fired crust", "$14.00", "Pizza"],
    ["Chicken Tikka Masala", "Tandoori chicken in creamy tomato sauce with aromatic spices served with basmati rice", "$15.95", "Indian Entrees"],
    ["Greek Salad", "Romaine lettuce tomatoes cucumbers kalamata olives feta cheese red onion with lemon oregano dressing", "$10.50", "Salads"],
    ["Lobster Roll", "Fresh Maine lobster meat with light mayo on toasted buttery roll served with chips", "$22.00", "Seafood Sandwiches"],
    ["Quinoa Buddha Bowl", "Organic quinoa with roasted chickpeas kale sweet potato tahini dressing and hemp seeds", "$13.50", "Healthy Bowls"],
    ["Beef Pho", "Traditional Vietnamese beef noodle soup with rice noodles fresh herbs bean sprouts and lime", "$12.75", "Noodle Soups"],
    ["Eggplant Parmesan", "Breaded eggplant layered with marinara mozzarella and parmesan served with pasta", "$15.25", "Italian Entrees"],
    ["Crab Cakes", "Maryland-style lump crab cakes with remoulade sauce and mixed greens", "$18.50", "Seafood Appetizers"],
    ["Tofu Stir Fry", "Crispy tofu with broccoli bell peppers snap peas in garlic ginger sauce over steamed rice", "$12.50", "Vegetarian Entrees"],
    ["Salmon Sushi Platter", "12 pieces of fresh salmon nigiri and sashimi with wasabi pickled ginger and soy sauce", "$19.95", "Sushi"],
    ["Caprese Sandwich", "Fresh mozzarella tomatoes basil pesto balsamic glaze on ciabatta bread", "$11.75", "Sandwiches"],
    ["Tom Yum Soup", "Spicy and sour Thai soup with shrimp lemongrass galangal mushrooms and kaffir lime leaves", "$11.50", "Soups"],
    ["Lentil Dal", "Red lentils simmered with turmeric cumin coriander served with rice and naan", "$11.95", "Vegan Entrees"],
    ["Fish and Chips", "Beer-battered cod with crispy fries malt vinegar and tartar sauce", "$16.00", "British Classics"],
    ["Veggie Burger", "House-made black bean and quinoa patty with avocado sprouts tomato on brioche bun", "$13.25", "Burgers"],
    ["Miso Ramen", "Rich miso broth with ramen noodles soft-boiled egg bamboo shoots nori and scallions", "$14.50", "Ramen"],
    ["Stuffed Bell Peppers", "Roasted bell peppers filled with rice vegetables herbs and melted cheese", "$13.75", "Vegetarian Entrees"],
    ["Scallop Risotto", "Pan-seared sea scallops over creamy parmesan risotto with white wine and lemon", "$26.50", "Seafood Specials"],
    ["Spring Rolls", "Fresh rice paper rolls with vegetables tofu rice noodles herbs and peanut dipping sauce", "$8.95", "Appetizers"],
    ["Oyster Po Boy", "Fried oysters with lettuce tomato pickles and remoulade on french bread", "$15.50", "Sandwiches"],
    ["Portobello Mushroom Steak", "Grilled portobello cap marinated in balsamic with roasted vegetables and quinoa", "$14.95", "Vegan Entrees"],
    ["Coconut Shrimp", "Jumbo shrimp breaded in shredded coconut served with sweet chili sauce", "$14.25", "Seafood Appetizers"],
];

const points = menuItems.map((menuItem, idx) => ({
    id: idx,
    vector: {
        text: `${menuItem[0]} ${menuItem[1]}`,
        model: "sentence-transformers/all-MiniLM-L6-v2",
    },
    payload: {
        item_name: menuItem[0],
        description: menuItem[1],
        price: menuItem[2],
        category: menuItem[3],
    },
}));

await client.upsert("items", { points });
```


## 6. Search the Menu Items

Now we can search the menu item dataset! We'll use the same `sentence-transformers/all-MiniLM-L6-v2` model in Cloud Inference to embed our query text, then find the best dishes matching that embedding.

```typescript
import { QdrantClient } from "@qdrant/js-client-rest";

const queryText = "vegetarian dishes";

const results = await client.query("items", {
    query: {
        text: queryText,
        model: "sentence-transformers/all-MiniLM-L6-v2",
    },
    with_payload: true,
    limit: 5,
});

for (const result of results.points) {
    console.log(`Item: ${result.payload?.item_name || "N/A"}`);
    console.log(`Score: ${result.score}`);
    console.log(`Description: ${result.payload?.description || "N/A"}`);
    console.log(`Price: ${result.payload?.price || "N/A"}`);
    console.log("---");
}
```



## That's Vector Search!

You've just performed semantic search on real menu item data. The query "vegetarian dishes" returned similar menu items based on meaning, not just keyword matching.

## What's Next?

- Explore [filtering](https://qdrant.tech/documentation/search/filtering/index.md) to combine semantic search with structured queries
- Learn about [collections](https://qdrant.tech/documentation/manage-data/collections/index.md) and advanced configuration options
- Check out more [examples and tutorials](https://qdrant.tech/documentation/tutorials-lp-overview/index.md)
- Install the [Qdrant Advisor skill](https://qdrant.tech/documentation/agentic-tools/skills/index.md#the-qdrant-advisor) so your coding agent gets current Qdrant guidance as you build
- Run through the [Production Checklist](https://qdrant.tech/documentation/production-checklist/index.md) before deploying to production